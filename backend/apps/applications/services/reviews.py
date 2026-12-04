"""Invite someone without a recruiter account to review one application.

The recruiter shares a revocable, expiring bearer link (only its hash is
stored). The reviewer reads a de-identified CV and leaves one scorecard; the
recruiter is notified and sees the aggregate in the workspace.
"""

import base64
import logging
import secrets
from copy import deepcopy
from datetime import timedelta
from hashlib import sha256

from django.conf import settings
from django.db import transaction
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.utils.translation import gettext as _

from apps.candidates.services import email_brand_context
from apps.cvs.models import CvAccessLog
from apps.cvs.services import record_application_snapshot_access
from apps.employers.models import EmployerNotification
from apps.employers.services import emit_employer_event
from apps.matching.selectors import reviewer_cv_profile
from apps.sitecontent.selectors import business_emails_enabled, email_sender
from common.email import send_html_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_path, employer_marketing_path
from common.vietnam_time import vietnam_now

from ..models import ApplicationReview, ApplicationReviewLink
from .policy import review_link_max_days

logger = logging.getLogger(__name__)
REVIEW_PAGE_PATH = employer_marketing_path('/danh-gia-ho-so')
# Link chấm một vòng phỏng vấn còn dùng được chừng này ngày sau giờ kết thúc dự kiến.
ROUND_LINK_DAYS_AFTER_END = 7

# Personal details a reviewer does not need to judge competence; hiding them
# (and the photo) reduces bias and limits the spread of candidate data.
MASKED_PERSONAL_FIELDS = ('email', 'phone', 'address', 'website', 'links', 'date_of_birth')
HIDDEN_SECTIONS = {'references'}  # third parties' contact details


class ReviewLinkUnavailable(ValueError):
    """Absent, expired and revoked links are indistinguishable (404)."""


def _token_hash(raw_token):
    return sha256(raw_token.encode('utf-8')).hexdigest()


def _derived_token(nonce):
    """HMAC(SECRET_KEY, nonce): re-derivable for a reminder, unknowable from the DB alone."""
    digest = salted_hmac('applications.review-link', nonce, algorithm='sha256').digest()
    return base64.urlsafe_b64encode(digest).rstrip(b'=').decode('ascii')


def review_page_url(raw_token):
    return f'{settings.EMPLOYER_FRONTEND_URL.rstrip("/")}{REVIEW_PAGE_PATH}/{raw_token}'


def round_link_expiry(interview):
    days = min(ROUND_LINK_DAYS_AFTER_END, review_link_max_days())
    return interview.ends_at + timedelta(days=days)


class ReviewNotShareable(ValueError):
    """This application cannot be sent to an outside reviewer; the message is user-facing."""


@transaction.atomic
def create_review_link(
    application,
    *,
    actor,
    reviewer_name,
    message='',
    expires_in_days=7,
    interview=None,
    email='',
):
    """Return ``(link, raw_token)``; the raw token is never persisted.

    ``interview``: the link scores that round and lasts until a week after it ends.
    ``email``: the link is emailed to the reviewer once the transaction commits.
    """
    # Reviewers only ever see a de-identified CV. Contact details cannot be stripped
    # from a file the candidate uploaded, so such a CV is shared as its extracted
    # profile (`reviewer_cv_profile`) and needs one.
    if (
        application.submitted_cv_version.source_file_key
        and reviewer_cv_profile(application) is None
    ):
        raise ReviewNotShareable(
            _(
                'CV tải lên chỉ chia sẻ được dưới dạng hồ sơ trích xuất đã ẩn thông tin liên hệ, '
                'mà hồ sơ này chưa có (ứng viên không đồng ý phân tích bằng AI hoặc chưa đọc được tệp).'
            )
        )
    nonce = secrets.token_urlsafe(24)
    raw_token = _derived_token(nonce)
    link = ApplicationReviewLink.objects.create(
        application=application,
        interview=interview,
        created_by=actor,
        reviewer_name=reviewer_name.strip(),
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
    if link.email:
        enqueue_review_link_email(link)
    return link, raw_token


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
            'action_url': review_page_url(_derived_token(link.token_nonce)),
            'home_url': settings.EMPLOYER_FRONTEND_URL.rstrip('/'),
            'email_settings_url': settings.EMPLOYER_FRONTEND_URL.rstrip('/'),
            'header_cta_label': _('Đánh giá'),
        }
        context['header_cta_url'] = context['action_url']
        send_html_email(
            subject=f'{title} · {brand["site_name"]}',
            text=render_to_string('applications/email/review_invitation.txt', context),
            html=render_to_string('applications/email/review_invitation.html', context),
            to=link.email,
            **email_sender(),
        )
    stamp = 'reminded_at' if reminder else 'emailed_at'
    ApplicationReviewLink.objects.filter(pk=link.pk).update(**{stamp: timezone.now()})
    return True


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


def deidentified_content(content_json):
    """CV content for reviewers: no photo, contacts or referees."""
    content = deepcopy(content_json or {})
    personal = content.get('personal_info') or {}
    for field in MASKED_PERSONAL_FIELDS:
        if field in personal:
            personal[field] = [] if isinstance(personal[field], list) else ''
    personal['avatar_asset_id'] = None
    content['sections'] = [
        section
        for section in content.get('sections', [])
        if isinstance(section, dict) and section.get('section_key') not in HIDDEN_SECTIONS
    ]
    return content


@transaction.atomic
def submit_review(raw_token, *, recommendation, rating=None, strengths='', concerns=''):
    """Create or update the link's scorecard; the recruiter is told once."""
    link = _active_link(raw_token, lock=True)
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
                action_path=employer_app_path(
                    f'/ho-so-ung-tuyen?job={link.application.job.public_id}'
                    f'&application={link.application.public_id}'
                ),
            )
    return review
