"""Vòng đời hồ sơ mô phỏng: nộp → NTD xem → chọn/loại → nhắn tin → hẹn phỏng vấn → kết quả.

Mọi bước gọi đúng service nghiệp vụ (lịch sử trạng thái, thông báo, realtime, đếm
hồ sơ…) như người thật bấm trên giao diện. Chỉ chọn hồ sơ mà CẢ ứng viên lẫn công ty
đều là mô phỏng: hồ sơ của ứng viên thật nộp vào tin mô phỏng không bị ai "xử lý giả".
"""

import logging
import random
from datetime import datetime, time, timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import APIException

from apps.applications.models import Application
from apps.applications.services import (
    ApplicationNotAllowed,
    change_application_status,
    create_application_record,
    mark_application_viewed,
    update_application_assessment,
    withdraw_application,
)
from apps.candidates.models import CandidateProfile
from apps.cvs.models import UserCv
from apps.employers.models import RecruiterProfile
from apps.jobs.models import Job, JobCategoryAssignment, publicly_available_job_filter
from apps.messaging.models import Conversation, InterviewAppointment, Message
from apps.messaging.services import (
    respond_to_interview,
    schedule_interview_for_application,
    send_message,
    start_candidate_conversation,
    start_recruiter_conversation,
)
from common.vietnam_time import VIETNAM_TZ

from ..domain import conversations as script
from ..domain.companies import short_brand
from ..domain.people import gender_of_given
from .accounts import showcase_email_filter
from .candidates import candidates_with_cv

logger = logging.getLogger(__name__)
Status = Application.Status
ActionErrors = (APIException, ApplicationNotAllowed, DjangoValidationError, ValueError, LookupError)


def simulated_applications():
    """Hồ sơ hiện hành mà ứng viên và công ty đều là mô phỏng."""
    return Application.objects.filter(
        showcase_email_filter('candidate__'),
        is_current=True,
        job__company__is_showcase=True,
        recruiter_deleted_at__isnull=True,
    )


def _attempt(label, func, *args, **kwargs):
    """Chạy một hành động; lỗi nghiệp vụ (hồ sơ đã đổi trạng thái, bị chặn…) thì bỏ qua."""
    try:
        return func(*args, **kwargs)
    except ActionErrors as error:
        logger.info('showcase: bỏ qua %s (%s)', label, error)
        return None


# ---------------------------------------------------------------- xưng hô


def _given(full_name):
    return (full_name or '').split()[-1] if full_name else ''


def _voice(application, rnd):
    """Giá trị điền vào kịch bản chat cho một hồ sơ."""
    poster = application.job.posted_by
    recruiter = RecruiterProfile.objects.filter(user=poster).first()
    profile = CandidateProfile.objects.filter(user=application.candidate).first()
    today = timezone.localdate()
    candidate_age = (
        today.year - profile.date_of_birth.year if profile and profile.date_of_birth else 26
    )
    recruiter_age = 26 + (poster.pk * 7) % 15  # ổn định theo người, không cần lưu
    voice = script.addressing(
        recruiter_gender=gender_of_given(
            _given(poster.full_name), getattr(recruiter, 'gender', '') or 'female'
        ),
        recruiter_age=recruiter_age,
        candidate_age=candidate_age,
        rnd=random.Random(poster.pk * 1000 + application.candidate_id),
    )
    company = application.job.company
    voice.update(
        c=_given(application.candidate.full_name),
        rn=_given(poster.full_name),
        rtitle=getattr(recruiter, 'position_title', '') or 'chuyên viên tuyển dụng',
        job=application.job.title,
        brand=short_brand(company.company_name, company.trade_name),
        day=rnd.choice(script.WEEKDAYS),
        salary=rnd.choice(script.SALARIES),
        notice=rnd.choice(script.NOTICES),
        city=(profile.address if profile else '') or 'Hà Nội',
    )
    return voice


def _say(application, sender_role, template, rnd, conversation=None):
    voice = _voice(application, rnd)
    body = script.render(template, **voice)
    if conversation is None:
        conversation = Conversation.objects.get(
            job_id=application.job_id, candidate_id=application.candidate_id
        )
    user = application.job.posted_by if sender_role == 'recruiter' else application.candidate
    return send_message(
        user, sender_role, conversation.public_id, kind=Message.Kind.TEXT, body=body
    )


# ---------------------------------------------------------------- ứng viên nộp hồ sơ


def _matching_jobs(cv):
    jobs = Job.objects.filter(publicly_available_job_filter(), company__is_showcase=True)
    if cv.position_id:
        same = jobs.filter(
            category_assignments__category_id=cv.position_id,
            category_assignments__role=JobCategoryAssignment.Role.PRIMARY_SPECIALIZATION,
        )
        if same.exists():
            return same
    return jobs


def _pick_candidate(rnd, now):
    pool = candidates_with_cv().distinct()
    if rnd.random() < 0.45:
        fresh = pool.filter(date_joined__gte=now - timedelta(days=3))
        if fresh.exists():
            pool = fresh
    busy = (
        Application.objects.filter(applied_at__gte=now - timedelta(days=14))
        .values('candidate_id')
        .annotate(total=Count('id'))
        .filter(total__gte=6)
        .values('candidate_id')
    )
    ids = list(pool.exclude(pk__in=busy).values_list('pk', flat=True)[:500])
    return pool.model.objects.get(pk=rnd.choice(ids)) if ids else None


def submit_application(rnd, *, now):
    candidate = _pick_candidate(rnd, now)
    if candidate is None:
        return None
    cv = (
        UserCv.objects.filter(user=candidate, latest_version__isnull=False)
        .order_by('-is_default', '-published_at', '-updated_at')
        .first()
    )
    if cv is None:
        return None
    applied = Application.objects.filter(candidate=candidate).values('job_id')
    ids = list(_matching_jobs(cv).exclude(pk__in=applied).values_list('pk', flat=True)[:300])
    if not ids:
        return None
    job = Job.objects.select_related('company', 'posted_by').get(pk=rnd.choice(ids))
    cover = ''
    if rnd.random() < 0.4:
        cover = script.render(
            rnd.choice(script.COVER_LETTERS),
            brand=short_brand(job.company.company_name, job.company.trade_name),
            job=job.title,
        )
    return _attempt(
        'nộp hồ sơ',
        create_application_record,
        candidate=candidate,
        job=job,
        cv=cv,
        cover_letter=cover,
        allow_ai_analysis=rnd.random() < 0.55,
        data_processing_consent=True,
        contact_name=candidate.full_name,
        contact_email=candidate.email,
        contact_phone=candidate.phone,
    )


# ---------------------------------------------------------------- nhà tuyển dụng


def _interview_slot(rnd, now):
    """Giờ phỏng vấn ngày làm việc, 1–6 ngày tới, 9h–16h30, tròn 30 phút."""
    local = now.astimezone(VIETNAM_TZ)
    day = local.date() + timedelta(days=rnd.randint(1, 6))
    while day.weekday() >= 5:
        day += timedelta(days=1)
    minutes = rnd.choice(range(9 * 60, 16 * 60 + 31, 30))
    start = datetime.combine(day, time(minutes // 60, minutes % 60), tzinfo=VIETNAM_TZ)
    return start


def _meeting_url(rnd):
    letters = 'abcdefghijkmnopqrstuvwxyz'

    def part(n):
        return ''.join(rnd.choice(letters) for _ in range(n))

    return f'https://meet.google.com/{part(3)}-{part(4)}-{part(3)}'


def _schedule_interview(rnd, application, now, replaces=None):
    online = rnd.random() < 0.5
    data = {
        'starts_at': _interview_slot(rnd, now),
        'duration_minutes': rnd.choice((30, 45, 45, 60)),
        'mode': InterviewAppointment.Mode.ONLINE if online else InterviewAppointment.Mode.ONSITE,
        'meeting_url': _meeting_url(rnd) if online else '',
        'location': '' if online else application.job.company.address,
        'round_name': rnd.choice(script.INTERVIEW_ROUNDS),
        'note': rnd.choice(script.INTERVIEW_NOTES),
        'notify_reviewers': False,
    }
    if replaces is not None:
        data['replaces'] = replaces.public_id
    return schedule_interview_for_application(
        application.job.posted_by, application.public_id, data
    )


def _conversation(application):
    return Conversation.objects.filter(
        job_id=application.job_id, candidate_id=application.candidate_id
    ).first()


def recruiter_step(rnd, application, now):
    """Bước tiếp theo hợp lý cho một hồ sơ, ở phía nhà tuyển dụng."""
    poster = application.job.posted_by
    status = application.status
    if status == Status.SUBMITTED:
        return _attempt('xem hồ sơ', mark_application_viewed, application, changed_by=poster)
    if status == Status.VIEWED:
        roll = rnd.random()
        if roll < 0.5:
            if rnd.random() < 0.5:
                _attempt(
                    'ghi chú',
                    update_application_assessment,
                    application,
                    changed_by=poster,
                    employer_note=rnd.choice(script.EMPLOYER_NOTES),
                )
            return _attempt(
                'chọn hồ sơ',
                change_application_status,
                application,
                changed_by=poster,
                status=Status.SHORTLISTED,
            )
        if roll < 0.8:
            return _attempt(
                'loại hồ sơ',
                change_application_status,
                application,
                changed_by=poster,
                status=Status.REJECTED,
            )
        return None
    if status == Status.SHORTLISTED:
        conversation = _conversation(application)
        if conversation is None or conversation.last_message_at is None:
            opened = _attempt(
                'mở hội thoại',
                start_recruiter_conversation,
                poster,
                application_public_id=application.public_id,
            )
            if opened is None:
                return None
            return _attempt(
                'nhắn mở đầu',
                _say,
                application,
                'recruiter',
                rnd.choice(script.RECRUITER_OPENERS),
                rnd,
                opened[0],
            )
        if conversation.last_sender_role == 'candidate' or rnd.random() < 0.3:
            _attempt(
                'nhắn trước lịch',
                _say,
                application,
                'recruiter',
                rnd.choice(script.RECRUITER_BEFORE_INVITE),
                rnd,
                conversation,
            )
            return _attempt('hẹn phỏng vấn', _schedule_interview, rnd, application, now)
        return None
    if status == Status.INTERVIEWED:
        return _after_interview(rnd, application, now)
    return None


def _after_interview(rnd, application, now):
    poster = application.job.posted_by
    interviews = application.interviews.order_by('-created_at')
    latest = interviews.first()
    if latest is None:
        return None
    if latest.status == InterviewAppointment.Status.RESCHEDULE_REQUESTED:
        return _attempt('đổi giờ', _schedule_interview, rnd, application, now, replaces=latest)
    if latest.status == InterviewAppointment.Status.DECLINED:
        return _attempt(
            'loại sau từ chối PV',
            change_application_status,
            application,
            changed_by=poster,
            status=Status.REJECTED,
        )
    ended = (
        latest.status == InterviewAppointment.Status.ACCEPTED
        and latest.ends_at <= now - timedelta(hours=1)
    )
    if not ended:
        return None
    conversation = _conversation(application)
    already_thanked = (
        conversation is not None
        and conversation.messages.filter(
            sender_role='recruiter', kind=Message.Kind.TEXT, created_at__gte=latest.ends_at
        ).exists()
    )
    if not already_thanked:
        return _attempt(
            'cảm ơn sau PV',
            _say,
            application,
            'recruiter',
            rnd.choice(script.RECRUITER_AFTER_INTERVIEW),
            rnd,
            conversation,
        )
    if latest.ends_at > now - timedelta(hours=20):
        return None
    if rnd.random() < 0.38:
        _attempt(
            'báo trúng tuyển',
            _say,
            application,
            'recruiter',
            rnd.choice(script.RECRUITER_OFFER),
            rnd,
            conversation,
        )
        return _attempt(
            'nhận việc',
            change_application_status,
            application,
            changed_by=poster,
            status=Status.ACCEPTED,
        )
    return _attempt(
        'không đạt PV',
        change_application_status,
        application,
        changed_by=poster,
        status=Status.REJECTED,
    )


def _due_for_recruiter(now):
    """Hồ sơ đã "nằm" đủ lâu ở trạng thái hiện tại để NTD xử lý tiếp."""
    return simulated_applications().filter(
        Q(status=Status.SUBMITTED, applied_at__lte=now - timedelta(minutes=40))
        | Q(status=Status.VIEWED, viewed_at__lte=now - timedelta(hours=3))
        | Q(status=Status.SHORTLISTED, shortlisted_at__lte=now - timedelta(hours=1))
        | Q(status=Status.INTERVIEWED, interviewed_at__lte=now - timedelta(hours=2))
    )


def recruiter_actions(rnd, count, *, now):
    done = 0
    due = _due_for_recruiter(now)
    recent = due.filter(applied_at__gte=now - timedelta(days=10))
    # Như NTD thật: hồ sơ đã đi xa (phỏng vấn, đã chọn) được xử lý trước hồ sơ mới nộp, để
    # luồng hẹn lịch và báo kết quả không bị chôn dưới hàng chờ "chưa xem"; tồn đọng cũ đi sau.
    ids = []
    for status in (Status.INTERVIEWED, Status.SHORTLISTED, Status.VIEWED, Status.SUBMITTED):
        ids += recent.filter(status=status).order_by('?').values_list('pk', flat=True)[: count * 2]
    ids += (
        due.exclude(pk__in=recent.values('pk')).order_by('?').values_list('pk', flat=True)[:count]
    )
    for pk in ids:
        if done >= count:
            break
        application = Application.objects.select_related(
            'job__posted_by', 'job__company', 'candidate'
        ).get(pk=pk)
        if recruiter_step(rnd, application, now) is not None:
            done += 1
    return done + answer_candidate_messages(rnd, max(1, count // 6), now=now)


def answer_candidate_messages(rnd, count, *, now):
    """NTD trả lời tin ứng viên nhắn hỏi (đã chờ ít nhất 20 phút)."""
    conversations = Conversation.objects.filter(
        showcase_email_filter('candidate__'),
        company__is_showcase=True,
        last_sender_role='candidate',
        last_message_kind=Message.Kind.TEXT,
        last_message_at__lte=now - timedelta(minutes=20),
    ).order_by('?')[:count]
    done = 0
    for conversation in conversations:
        application = (
            Application.objects.filter(
                job_id=conversation.job_id, candidate_id=conversation.candidate_id, is_current=True
            )
            .select_related('job__posted_by', 'job__company', 'candidate')
            .first()
        )
        if application is None or application.status in Application.TERMINAL_STATUSES:
            continue
        if application.status == Status.SHORTLISTED:
            continue  # recruiter_step sẽ gửi lịch hẹn
        template = (
            rnd.choice(script.RECRUITER_PREP_TIPS)
            if application.status == Status.INTERVIEWED
            else rnd.choice(script.RECRUITER_ANSWERS)
        )
        if _attempt(
            'trả lời ứng viên', _say, application, 'recruiter', template, rnd, conversation
        ):
            done += 1
    return done


# ---------------------------------------------------------------- phía ứng viên


def respond_to_invitations(rnd, count, *, now):
    pending = InterviewAppointment.objects.filter(
        showcase_email_filter('conversation__candidate__'),
        conversation__company__is_showcase=True,
        status=InterviewAppointment.Status.PROPOSED,
        created_at__lte=now - timedelta(minutes=15),
        starts_at__gt=now + timedelta(hours=1),
    ).select_related('conversation__candidate', 'application')[:count]
    done = 0
    for interview in pending:
        roll = rnd.random()
        if roll < 0.84:
            action, note = 'accept', ''
        elif roll < 0.93:
            action, note = 'reschedule', rnd.choice(script.RESCHEDULE_NOTES)
        else:
            action, note = 'decline', rnd.choice(script.DECLINE_NOTES)
        candidate = interview.conversation.candidate
        if _attempt(
            'trả lời lời mời', respond_to_interview, candidate, interview.public_id, action, note
        ):
            done += 1
            if action == 'accept' and rnd.random() < 0.6:
                application = Application.objects.select_related(
                    'job__posted_by', 'job__company', 'candidate'
                ).get(pk=interview.application_id)
                _attempt(
                    'nhắn xác nhận',
                    _say,
                    application,
                    'candidate',
                    rnd.choice(script.CANDIDATE_AFTER_ACCEPT),
                    rnd,
                    interview.conversation,
                )
    return done


def reply_to_recruiters(rnd, count, *, now):
    """Ứng viên trả lời tin NTD (sau 10 phút đến vài giờ)."""
    conversations = Conversation.objects.filter(
        showcase_email_filter('candidate__'),
        company__is_showcase=True,
        last_sender_role='recruiter',
        last_message_kind=Message.Kind.TEXT,
        last_message_at__lte=now - timedelta(minutes=rnd.choice((10, 25, 60, 120))),
    ).order_by('?')[:count]
    done = 0
    for conversation in conversations:
        application = (
            Application.objects.filter(
                job_id=conversation.job_id, candidate_id=conversation.candidate_id, is_current=True
            )
            .select_related('job__posted_by', 'job__company', 'candidate')
            .first()
        )
        if application is None or application.status == Status.WITHDRAWN:
            continue
        if application.status == Status.ACCEPTED:
            template = rnd.choice(script.CANDIDATE_OFFER_REPLY)
        elif application.status == Status.INTERVIEWED:
            latest = application.interviews.order_by('-created_at').first()
            if latest is not None and latest.ends_at <= now:
                template = rnd.choice(script.CANDIDATE_AFTER_INTERVIEW)
            else:
                template = rnd.choice(script.CANDIDATE_THANKS)
        elif application.status == Status.SHORTLISTED:
            template = rnd.choice(script.CANDIDATE_OPENER_REPLIES)
        else:
            template = rnd.choice(script.CANDIDATE_THANKS)
        if _attempt('trả lời NTD', _say, application, 'candidate', template, rnd, conversation):
            done += 1
    return done


def ask_questions(rnd, count, *, now):
    """Vài ứng viên vừa nộp nhắn hỏi thêm về tin."""
    recent = simulated_applications().filter(
        status__in=(Status.SUBMITTED, Status.VIEWED),
        applied_at__gte=now - timedelta(days=2),
        applied_at__lte=now - timedelta(minutes=30),
    )
    done = 0
    for application in recent.select_related(
        'job__posted_by', 'job__company', 'candidate'
    ).order_by('?')[: count * 2]:
        if done >= count:
            break
        chatted = Conversation.objects.filter(
            candidate_id=application.candidate_id,
            job_id=application.job_id,
            last_message_at__isnull=False,
        )
        if chatted.exists():
            continue
        opened = _attempt(
            'ứng viên mở hội thoại',
            start_candidate_conversation,
            application.candidate,
            application.job.public_id,
        )
        if opened and _attempt(
            'ứng viên hỏi',
            _say,
            application,
            'candidate',
            rnd.choice(script.CANDIDATE_QUESTIONS),
            rnd,
            opened[0],
        ):
            done += 1
    return done


def withdraw_some(rnd, *, now):
    """Thỉnh thoảng một ứng viên rút hồ sơ chưa được phản hồi."""
    application = (
        simulated_applications()
        .filter(
            status__in=(Status.SUBMITTED, Status.VIEWED), applied_at__lte=now - timedelta(days=1)
        )
        .select_related('candidate')
        .order_by('?')
        .first()
    )
    if application is None:
        return None
    return _attempt(
        'rút hồ sơ',
        withdraw_application,
        candidate=application.candidate,
        public_id=application.public_id,
    )
