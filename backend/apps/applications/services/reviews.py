"""Phiếu đánh giá hồ sơ: link chấm cá nhân và phiếu Sàng lọc của người phụ trách (ADR-0043).

Ai không dự buổi phỏng vấn mà cần chấm (đồng nghiệp cùng công ty hoặc người ngoài) nhận
một link cá nhân, cho hồ sơ (sàng lọc) hoặc cho một vòng: thu hồi được, có hạn, chỉ lưu
mã băm. Đồng nghiệp còn nhận thông báo trong ProCV. Người nhận đọc CV đã nộp như người
phụ trách (bản dựng hoặc tệp gốc, cùng hồ sơ trích xuất) và gửi một phiếu.
"""

import base64
import logging
import secrets
import string
from datetime import timedelta
from hashlib import sha256

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy as _lazy

from apps.cvs.models import CvAccessLog
from apps.cvs.services import record_application_snapshot_access
from apps.employers.models import EmployerNotification, company_colleagues
from apps.employers.selectors import email_company_card
from apps.employers.services import emit_employer_event
from apps.sitecontent.selectors import (
    business_emails_enabled,
    email_brand_context,
    email_sender,
    render_email,
)
from common.email import EmailPriority, send_html_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_path, employer_marketing_path, employer_marketing_url
from common.vietnam_time import vietnam_now

from ..models import ApplicationReview, ApplicationReviewLink
from .locking import lock_recruiter_application
from .policy import review_link_max_days

logger = logging.getLogger(__name__)
# Link ngắn: tuyendung.procv.site/d/<12 ký tự>. Link cũ /danh-gia-ho-so/<43 ký tự> vẫn mở được.
REVIEW_PAGE_PATH = employer_marketing_path('/d')
# Thông báo của đồng nghiệp nhận link mở trang lịch, trang này đổi sang link chấm.
RECIPIENT_LINK_PATH = employer_app_path('/lich-phong-van')
SHORT_TOKEN_LENGTH = 12
_BASE62 = string.digits + string.ascii_letters
# Một lần mời tối đa chừng này đồng nghiệp.
MAX_COLLEAGUES_PER_INVITE = 10
# Một lần mời tối đa chừng này người ngoài (mỗi người một link).
MAX_OUTSIDERS_PER_INVITE = 10
# Mỗi link được nhắc (tự động hoặc bấm "Nhắc") tối đa một lần trong khoảng này.
REMIND_COOLDOWN = timedelta(hours=24)
# Link chấm một vòng phỏng vấn còn dùng được chừng này ngày sau giờ kết thúc dự kiến.
ROUND_LINK_DAYS_AFTER_END = 7

# Một vòng phỏng vấn có tối đa ngần này link chấm còn hiệu lực.
MAX_ROUND_LINKS = 10


class ReviewLinkUnavailable(ValueError):
    """Absent, expired and revoked links are indistinguishable (404)."""


def _token_hash(raw_token):
    return sha256(raw_token.encode('utf-8')).hexdigest()


def _derived_token(nonce, *, short=True):
    """HMAC(SECRET_KEY, nonce): re-derivable for a reminder, unknowable from the DB alone.

    New links use 12 base62 characters (~71 bits, behind a per-IP throttle); links made
    before ADR-0043 used the full 43-character base64 digest."""
    digest = salted_hmac('applications.review-link', nonce, algorithm='sha256').digest()
    if not short:
        return base64.urlsafe_b64encode(digest).rstrip(b'=').decode('ascii')
    number = int.from_bytes(digest, 'big')
    chars = []
    for _index in range(SHORT_TOKEN_LENGTH):
        number, rest = divmod(number, len(_BASE62))
        chars.append(_BASE62[rest])
    return ''.join(chars)


def link_token(link):
    """The raw token of a link created with a nonce (short or legacy form)."""
    token = _derived_token(link.token_nonce)
    if _token_hash(token) == link.token_hash:
        return token
    return _derived_token(link.token_nonce, short=False)


def review_stage_path(application, interview=None):
    """Tab Đánh giá của drawer hồ sơ, mở sẵn chi tiết một chặng: Sàng lọc hoặc một vòng."""
    stage = interview.public_id if interview is not None else 'screening'
    return employer_app_path(
        f'/ho-so-ung-tuyen?job={application.job.public_id}&application={application.public_id}'
        f'&tab=reviews&stage={stage}'
    )


def review_page_path(raw_token):
    return f'{REVIEW_PAGE_PATH}/{raw_token}'


def review_page_url(raw_token):
    return f'{settings.EMPLOYER_FRONTEND_URL.rstrip("/")}{review_page_path(raw_token)}'


def link_url(link):
    return review_page_url(link_token(link))


def round_link_expiry(interview):
    days = min(ROUND_LINK_DAYS_AFTER_END, review_link_max_days())
    return interview.ends_at + timedelta(days=days)


class ReviewLinkRejected(ValueError):
    """Không tạo được link (vòng không còn mời được, quá số link); thông báo cho NTD."""


class ReviewNotOpen(ValueError):
    """Link chấm một vòng phỏng vấn chưa bắt đầu: chỉ đọc CV, chưa gửi phiếu được."""


def link_review_open(link, now=None):
    """Link gắn vòng nhận phiếu từ giờ bắt đầu của buổi đã nhận, để chấm ngay trong buổi;
    link hồ sơ luôn nhận."""
    interview = link.interview
    if interview is None:
        return True
    return interview.status == 'accepted' and (now or timezone.now()) >= interview.starts_at


def link_round_ended(link, now=None):
    """Vòng của link đã nhận và đã kết thúc: mốc mời và nhắc chấm."""
    interview = link.interview
    return (
        interview is not None
        and interview.status == 'accepted'
        and (now or timezone.now()) >= interview.ends_at
    )


def active_review_links(**filters):
    return ApplicationReviewLink.objects.filter(
        revoked_at__isnull=True, expires_at__gt=timezone.now(), **filters
    )


@transaction.atomic
def create_review_link(
    application,
    *,
    actor,
    reviewer_name='',
    message='',
    expires_in_days=7,
    interview=None,
    email='',
    recipient=None,
    notify=True,
):
    """Return ``(link, raw_token, created)``; the raw token is never persisted.

    ``interview``: a round of this application (organizer only, checked by the caller's
    queryset): the link scores that round and lasts until a week after it ends.
    ``recipient``: a colleague; an active link for the same target is returned again
    instead of a second one, and the colleague is told in ProCV as well as by email.
    ``email``: the link is emailed to the reviewer once the transaction commits.
    ``notify=False``: no email or notice now (links put in an exported schedule file).
    """
    if recipient is not None:
        existing = active_review_links(
            application=application, interview=interview, recipient=recipient
        ).first()
        if existing is not None:
            return existing, link_token(existing), False
    if interview is not None:
        _check_round(application, interview)
    nonce = secrets.token_urlsafe(24)
    raw_token = _derived_token(nonce)
    if recipient is not None:
        reviewer_name = recipient.full_name or recipient.email
        email = recipient.email
    link = ApplicationReviewLink.objects.create(
        application=application,
        interview=interview,
        created_by=actor,
        recipient=recipient,
        reviewer_name=reviewer_name.strip()[:120],
        email=(email or '').strip().lower(),
        message=message.strip(),
        token_hash=_token_hash(raw_token),
        token_nonce=nonce,
        expires_at=(
            round_link_expiry(interview)
            if interview is not None
            else timezone.now() + timedelta(days=min(expires_in_days, review_link_max_days()))
        ),
    )
    if notify and link.email:
        enqueue_review_link_email(link)
    if notify and recipient is not None:
        notify_link_recipient(link, kind='invited', actor=actor)
    return link, raw_token, True


def _invited_colleagues(actor, public_ids, interview):
    ids = [value for value in dict.fromkeys(public_ids or []) if value]
    if len(ids) > MAX_COLLEAGUES_PER_INVITE:
        raise ReviewLinkRejected(
            _('Mỗi lần mời tối đa %(count)s đồng nghiệp.') % {'count': MAX_COLLEAGUES_PER_INVITE}
        )
    users = list(company_colleagues(actor).filter(public_id__in=ids))
    if len(users) != len(ids):
        raise ReviewLinkRejected(_('Chỉ mời được đồng nghiệp đang hoạt động trong công ty.'))
    if interview is not None:
        joined = {user.pk for user in interview.interviewers.all()}
        attending = [user for user in users if user.pk in joined]
        if attending:
            raise ReviewLinkRejected(
                _('%(name)s là người phỏng vấn vòng này và chấm ngay trong ProCV.')
                % {'name': attending[0].full_name or attending[0].email}
            )
    return users


def _outside_colleague(application, actor, outside):
    """``public_id`` của đồng nghiệp có email người ngoài vừa nhập (nếu có).

    Mời qua email như người ngoài thì đồng nghiệp không nhận thông báo trong ProCV, không
    được dùng lại link còn hạn, và người phỏng vấn của vòng lọt qua kiểm tra. Email của
    ứng viên bị từ chối: ứng viên không đọc phiếu chấm hồ sơ của chính mình.
    """
    email = ((outside or {}).get('email') or '').strip()
    if not email:
        return None
    candidate = application.candidate
    if email.lower() in {
        (value or '').lower() for value in (candidate.email, application.contact_email)
    }:
        raise ReviewLinkRejected(
            _('Email này là của ứng viên, không mời ứng viên đánh giá chính mình.')
        )
    return (
        company_colleagues(actor)
        .filter(email__iexact=email)
        .values_list('public_id', flat=True)
        .first()
    )


@transaction.atomic
def invite_reviewers(
    application,
    *,
    actor,
    colleagues=(),
    outsiders=(),
    interview=None,
    message='',
    expires_in_days=7,
):
    """Một lần mời: đồng nghiệp (``public_id``) và/hoặc người ngoài (``[{name, email}]``).

    Trả ``[(link, raw_token, created)]``; đồng nghiệp đã có link còn hiệu lực cho cùng mục
    tiêu thì nhận lại link đó (không gửi thông báo lần nữa). Người ngoài mang email của
    một đồng nghiệp được mời như đồng nghiệp đó.
    """
    colleagues = list(colleagues or [])
    others = []
    for outside in outsiders or ():
        colleague = _outside_colleague(application, actor, outside)
        if colleague:
            colleagues.append(colleague)
        else:
            others.append(outside)
    if not colleagues and not others:
        raise ReviewLinkRejected(_('Hãy chọn người nhận.'))
    shared = {
        'actor': actor,
        'interview': interview,
        'message': message,
        'expires_in_days': expires_in_days,
    }
    results = [
        create_review_link(application, recipient=user, **shared)
        for user in _invited_colleagues(actor, colleagues, interview)
    ]
    results += [
        create_review_link(
            application, reviewer_name=outside['name'], email=outside.get('email', ''), **shared
        )
        for outside in others
    ]
    return results


def _check_round(application, interview):
    if interview.application_id != application.pk:
        raise ReviewLinkRejected(_('Vòng phỏng vấn không thuộc hồ sơ này.'))
    # Người gọi là người đăng tin (queryset của view), tức người tổ chức buổi.
    if not interview.round_actions('organizer', timezone.now())['invite_reviewers']:
        raise ReviewLinkRejected(_('Vòng này không còn mời đánh giá được.'))
    active = ApplicationReviewLink.objects.filter(
        interview=interview, revoked_at__isnull=True, expires_at__gt=timezone.now()
    ).count()
    if active >= MAX_ROUND_LINKS:
        raise ReviewLinkRejected(
            _('Mỗi vòng có tối đa %(count)s link đánh giá còn hiệu lực.')
            % {'count': MAX_ROUND_LINKS}
        )


def enqueue_review_link_email(link, *, reminder=False):
    """Gửi (hoặc nhắc) link qua email sau khi transaction ghi xong; lỗi hàng đợi không chặn."""
    link_id = link.pk

    def enqueue():
        from ..tasks import send_review_link_email as task

        try:
            task.delay(link_id, reminder=reminder)
        except Exception:  # noqa: BLE001 - HR vẫn sao chép được link
            logger.exception('Unable to enqueue review link email %s.', link_id)

    transaction.on_commit(enqueue)


def send_review_link_email(link_id, *, reminder=False):
    """Email the reviewer their link; returns True when sent.

    Only links with a nonce can be re-sent (the token is derived, never stored).
    """
    link = (
        ApplicationReviewLink.objects.select_related(
            'application__job__company', 'created_by', 'interview'
        )
        .filter(pk=link_id, revoked_at__isnull=True, expires_at__gt=timezone.now())
        .exclude(email='')
        .exclude(token_nonce='')
        .first()
    )
    if link is None or not business_emails_enabled():
        return False
    if reminder and hasattr(link, 'review'):
        return False
    job = link.application.job
    interview = link.interview
    inviter = link.created_by
    # Người nhận không có tài khoản: dùng ngôn ngữ của người mời.
    with recipient_language(inviter):
        brand = email_brand_context()
        title = (
            _('Nhắc: mời bạn đánh giá ứng viên vị trí %(job)s')
            if reminder
            else _('Mời bạn đánh giá ứng viên vị trí %(job)s')
        ) % {'job': job.title}
        context = {
            'brand': brand,
            'site_name': brand['site_name'],
            'title': title,
            'reviewer_name': link.reviewer_name,
            'inviter_name': (inviter.full_name or inviter.email) if inviter else '',
            'company_name': job.company.company_name,
            'job_title': job.title,
            'round_name': (interview.round_name if interview else '') or '',
            'starts_at_text': (
                vietnam_now(interview.starts_at).strftime('%H:%M %d/%m/%Y') if interview else ''
            ),
            'message': link.message,
            'reminder': reminder,
            'expires_at_text': vietnam_now(link.expires_at).strftime('%H:%M %d/%m/%Y'),
            'action_url': link_url(link),
            'home_url': employer_marketing_url(),
            'header_label': _('Đánh giá ứng viên'),
            'company': email_company_card(job.company.public_id),
            'footer_reason': _(
                'Bạn nhận email này vì được mời đánh giá ứng viên trên %(site)s. '
                'Link hết hạn thì email không còn tác dụng.'
            )
            % {'site': brand['site_name']},
        }
        delivered = send_html_email(
            kind='review_invitation_reminder' if reminder else 'review_invitation',
            priority=EmailPriority.BULK if reminder else EmailPriority.TRANSACTIONAL,
            subject=f'{title} · {brand["site_name"]}',
            text=render_email('applications/email/review_invitation.txt', context),
            html=render_email('applications/email/review_invitation.html', context),
            to=link.email,
            **email_sender(),
        )
    # Địa chỉ không định tuyến được (vd @demo.local): không đóng dấu như đã gửi.
    if not delivered:
        return False
    stamp = 'reminded_at' if reminder else 'emailed_at'
    ApplicationReviewLink.objects.filter(pk=link.pk).update(**{stamp: timezone.now()})
    return True


LINK_REQUEST_MESSAGES = {
    ('invited', False): _lazy('%(actor)s mời bạn đánh giá hồ sơ %(candidate)s (%(job)s).'),
    ('invited', True): _lazy(
        '%(actor)s mời bạn đánh giá buổi phỏng vấn %(candidate)s (%(job)s) lúc %(time)s. '
        'Bạn đọc CV ngay được và gửi phiếu từ lúc buổi bắt đầu.'
    ),
    ('ended', True): _lazy('Buổi phỏng vấn %(candidate)s (%(job)s) đã kết thúc, mời bạn đánh giá.'),
    ('reminder', False): _lazy('Nhắc: bạn chưa đánh giá hồ sơ %(candidate)s (%(job)s).'),
    ('reminder', True): _lazy('Nhắc: bạn chưa đánh giá buổi phỏng vấn %(candidate)s (%(job)s).'),
}


def notify_link_recipient(link, *, kind, actor=None, stamp=''):
    """Báo trong ProCV cho đồng nghiệp nhận link; thông báo mở thẳng trang chấm."""
    recipient = link.recipient
    if recipient is None:
        return
    application = link.application
    interview = link.interview
    candidate = application.candidate
    with recipient_language(recipient):
        message = str(LINK_REQUEST_MESSAGES[(kind, interview is not None)]) % {
            'actor': (actor.full_name or actor.email) if actor else '',
            'candidate': candidate.full_name or _('ứng viên'),
            'job': application.job.title,
            'time': vietnam_now(interview.starts_at).strftime('%H:%M %d/%m/%Y')
            if interview
            else '',
        }
    emit_employer_event(
        recipient=recipient,
        actor=actor,
        event_type=(
            EmployerNotification.EventType.INTERVIEW_REVIEW_REQUESTED
            if interview is not None
            else EmployerNotification.EventType.APPLICATION_REVIEW_REQUESTED
        ),
        dedupe_key=f'review-link-{kind}:{link.public_id}:{stamp}',
        message=message,
        subject_public_id=application.public_id,
        # Không lưu token vào thông báo: trang lịch hỏi lại link qua `review-links/<id>/`.
        action_path=f'{RECIPIENT_LINK_PATH}?review_link={link.public_id}',
    )


def recipient_review_link(user, link_public_id):
    """Link chấm còn hiệu lực mà ``user`` là người nhận; ``ReviewLinkUnavailable`` nếu không."""
    link = (
        active_review_links(public_id=link_public_id, recipient=user)
        .select_related('application__job', 'application__candidate', 'interview')
        .first()
    )
    if link is None or not link.token_nonce:
        raise ReviewLinkUnavailable
    return link


def remind_review_link(link, *, actor=None, now=None):
    """Nhắc người giữ link chưa chấm: email (nếu có) và thông báo (đồng nghiệp).

    Trả False khi chưa nhắc được (đã chấm, vừa nhắc trong 24 giờ, không có kênh nào).
    """
    now = now or timezone.now()
    if hasattr(link, 'review') or not (link.email or link.recipient_id):
        return False
    last = max(filter(None, (link.emailed_at, link.reminded_at)), default=None)
    if last and last > now - REMIND_COOLDOWN:
        return False
    ApplicationReviewLink.objects.filter(pk=link.pk).update(reminded_at=now)
    link.reminded_at = now
    if link.email:
        enqueue_review_link_email(link, reminder=True)
    notify_link_recipient(link, kind='reminder', actor=actor, stamp=f'{now:%Y%m%d%H%M}')
    return True


@transaction.atomic
def remind_application_review_link(application, *, link_public_id, actor):
    """Nút "Nhắc" của người phụ trách; link vòng chỉ nhắc được sau khi buổi kết thúc."""
    link = (
        active_review_links(application=application, public_id=link_public_id)
        .select_for_update(of=('self',))
        .select_related('interview', 'recipient', 'application__job', 'application__candidate')
        .first()
    )
    if link is None:
        raise ReviewLinkUnavailable
    if link.interview_id and not link_round_ended(link):
        raise ReviewLinkRejected(_('Chỉ nhắc được sau khi buổi phỏng vấn kết thúc.'))
    if hasattr(link, 'review'):
        raise ReviewLinkRejected(_('Người này đã gửi đánh giá.'))
    if not remind_review_link(link, actor=actor):
        raise ReviewLinkRejected(
            _('Người này vừa được nhắc trong 24 giờ qua.')
            if link.email or link.recipient_id
            else _('Link không có email: hãy gửi lại link cho người nhận.')
        )
    return link


def notify_round_links_ended(interview):
    """Buổi kết thúc: đồng nghiệp giữ link của vòng nhận lời mời chấm trong ProCV."""
    links = active_review_links(
        interview=interview, recipient__isnull=False, review__isnull=True
    ).select_related('recipient', 'interview', 'application__job', 'application__candidate')
    for link in links:
        notify_link_recipient(link, kind='ended')


def _screening_fields(data):
    return {
        'recommendation': data['recommendation'],
        'rating': data.get('rating'),
        'strengths': (data.get('strengths') or '').strip(),
        'concerns': (data.get('concerns') or '').strip(),
    }


@transaction.atomic
def save_screening_review(application, *, changed_by, data):
    """Phiếu Sàng lọc của người phụ trách (thay sao "Đánh giá nội bộ", ADR-0043)."""
    application = lock_recruiter_application(application, changed_by=changed_by)
    review, _created = ApplicationReview.objects.update_or_create(
        application=application,
        author=changed_by,
        source=ApplicationReview.Source.MEMBER,
        interview=None,
        defaults=_screening_fields(data),
    )
    return review


def _screening_proxy(application, review_id):
    review = ApplicationReview.objects.filter(
        pk=review_id,
        application=application,
        interview__isnull=True,
        source=ApplicationReview.Source.PROXY,
    ).first()
    if review is None:
        raise ReviewLinkUnavailable
    return review


@transaction.atomic
def save_screening_proxy_review(application, *, changed_by, data, review_id=None):
    """HR nhập thay phiếu Sàng lọc cho người chỉ nhận xét miệng (vd trưởng nhóm đọc CV)."""
    application = lock_recruiter_application(application, changed_by=changed_by)
    fields = {**_screening_fields(data), 'reviewer_name': data['reviewer_name'].strip()}
    if review_id is None:
        return ApplicationReview.objects.create(
            source=ApplicationReview.Source.PROXY,
            application=application,
            author=changed_by,
            **fields,
        )
    review = _screening_proxy(application, review_id)
    for field, value in fields.items():
        setattr(review, field, value)
    review.save(update_fields=[*fields, 'updated_at'])
    return review


@transaction.atomic
def delete_screening_proxy_review(application, *, changed_by, review_id):
    application = lock_recruiter_application(application, changed_by=changed_by)
    _screening_proxy(application, review_id).delete()


def revoke_review_link(application, *, link_public_id):
    link = ApplicationReviewLink.objects.filter(
        application=application, public_id=link_public_id
    ).first()
    if link is None:
        raise ReviewLinkUnavailable
    if link.revoked_at is None:
        link.revoked_at = timezone.now()
        link.save(update_fields=['revoked_at'])
    return link


def _active_link(raw_token, *, lock=False):
    if not raw_token or len(raw_token) > 200:
        raise ReviewLinkUnavailable
    queryset = ApplicationReviewLink.objects.select_related(
        'interview',
        'application__job__company',
        'application__candidate',
        'application__submitted_cv_version__template_version',
    )
    if lock:
        queryset = queryset.select_for_update(of=('self',))
    link = queryset.filter(
        token_hash=_token_hash(raw_token),
        revoked_at__isnull=True,
        expires_at__gt=timezone.now(),
    ).first()
    if link is None:
        raise ReviewLinkUnavailable
    return link


@transaction.atomic
def open_review_link(raw_token, *, request):
    """Resolve the link for reading and audit the access."""
    link = _active_link(raw_token, lock=True)
    link.open_count += 1
    link.last_opened_at = timezone.now()
    link.save(update_fields=['open_count', 'last_opened_at'])
    record_application_snapshot_access(
        version=link.application.submitted_cv_version,
        actor=None,
        actor_type=CvAccessLog.ActorType.ANONYMOUS,
        request=request,
        channel=CvAccessLog.AccessChannel.SHARED_LINK,
    )
    return link


def review_link_cv_file(raw_token):
    """``(application, stream)`` của tệp CV gốc cho người giữ link; stream None nếu CV dựng
    trên web. Lần mở trang đã ghi nhật ký truy cập nên tải tệp không ghi thêm."""
    from .recruiter_cv import open_application_cv_file

    link = _active_link(raw_token)
    return link.application, open_application_cv_file(link.application)


@transaction.atomic
def submit_review(raw_token, *, recommendation, rating=None, strengths='', concerns=''):
    """Create or update the link's scorecard; the recruiter is told once."""
    link = _active_link(raw_token, lock=True)
    if not link_review_open(link):
        raise ReviewNotOpen(
            _('Buổi phỏng vấn chưa bắt đầu. Bạn gửi được đánh giá từ lúc buổi bắt đầu.')
        )
    review, created = ApplicationReview.objects.update_or_create(
        link=link,
        defaults={
            'source': ApplicationReview.Source.LINK,
            'application': link.application,
            'interview_id': link.interview_id,
            'recommendation': recommendation,
            'rating': rating,
            'strengths': strengths.strip(),
            'concerns': concerns.strip(),
        },
    )
    recruiter = link.application.job.posted_by
    if created and recruiter is not None:
        candidate = link.application.candidate
        with recipient_language(recruiter):
            emit_employer_event(
                recipient=recruiter,
                event_type=EmployerNotification.EventType.APPLICATION_REVIEW_SUBMITTED,
                dedupe_key=f'application-review:{link.public_id}',
                message=_(
                    '%(reviewer)s đã gửi đánh giá "%(recommendation)s" cho hồ sơ '
                    '%(candidate)s — %(job)s.'
                )
                % {
                    'reviewer': link.reviewer_name,
                    'recommendation': ApplicationReview.Recommendation(recommendation).label,
                    'candidate': candidate.full_name or candidate.email,
                    'job': link.application.job.title,
                },
                subject_public_id=link.application.public_id,
                metadata={'application_public_id': link.application.public_id},
                action_path=review_stage_path(link.application, link.interview),
            )
    return review
