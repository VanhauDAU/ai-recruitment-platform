"""Email tổng hợp hằng ngày các nhắc việc NTD chưa đọc.

Chuông nhắc (ứng viên chờ kết quả phỏng vấn, hồ sơ sắp tự từ chối) tạo ngay khi đến
hạn; email thì gom lại: mỗi người nhận tối đa MỘT email mỗi ngày, vào giờ cấu hình,
liệt kê theo tin. Người đã đọc các chuông đó hoặc đã tắt ``recruiter_reminder_email``
thì không nhận. Số liệu trong email đọc lại từ hồ sơ lúc gửi, nên việc đã xử lý xong
không còn hiện.
"""

from collections import defaultdict
from datetime import datetime, time, timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.translation import gettext as _
from django.utils.translation import ngettext

from apps.accounts.services import is_account_accessible
from apps.employers.models import EmployerNotification, EmployerNotificationPreference
from apps.jobs.models import Job
from apps.sitecontent.selectors import (
    business_emails_enabled,
    email_brand_context,
    email_sender,
    get_int_setting,
    render_email,
)
from common.email import EmailPriority, send_html_email
from common.i18n import recipient_language
from common.portal_paths import employer_app_path
from common.vietnam_time import VIETNAM_TZ, vietnam_now

from ..models import Application
from .policy import interview_decision_reminder_delay
from .recruiter_alerts import EMPLOYER_SETTINGS_PATH
from .reminders import REMINDER_AUTO_REJECTION, REMINDER_INTERVIEW_RESULT

DIGEST_WINDOW = timedelta(hours=24)


def reminder_digest_hour():
    return min(max(get_int_setting('recruiter_reminder_digest_hour', 8), 0), 23)


def _delivery_boundary(now):
    """Mốc gửi của hôm nay (giờ Việt Nam); ``None`` khi chưa tới giờ."""
    local = vietnam_now(now)
    boundary = datetime.combine(local.date(), time(hour=reminder_digest_hour()), VIETNAM_TZ)
    return boundary if local >= boundary else None


def send_recruiter_reminder_digests(*, now=None, batch_size=500):
    """Gửi email tổng hợp cho NTD còn nhắc chưa đọc trong 24 giờ trước mốc gửi hôm nay.

    Beat gọi mỗi giờ: lượt đầu sau mốc gửi, lượt sau chỉ bù người chưa nhận (lỡ lượt vì
    deploy). Nhắc tạo sau mốc chờ email ngày mai. Trả số email đã gửi.
    """
    now = now or timezone.now()
    boundary = _delivery_boundary(now)
    if boundary is None or not business_emails_enabled():
        return 0
    pending = defaultdict(set)
    for recipient_id, job_public_id in (
        EmployerNotification.objects.filter(
            event_type=EmployerNotification.EventType.APPLICATION_AWAITING_REPLY,
            metadata__reminder__in=[REMINDER_INTERVIEW_RESULT, REMINDER_AUTO_REJECTION],
            read_at__isnull=True,
            created_at__gt=boundary - DIGEST_WINDOW,
            created_at__lte=boundary,
        )
        .exclude(recipient__employer_notification_preference__recruiter_reminder_email=False)
        .exclude(recipient__employer_notification_preference__reminder_digest_sent_at__gte=boundary)
        .order_by('recipient_id')
        .values_list('recipient_id', 'metadata__job_public_id')
    ):
        if len(pending) >= batch_size and recipient_id not in pending:
            break
        pending[recipient_id].add(job_public_id)
    if not pending:
        return 0
    # Đóng dấu trước khi gửi: lỗi giữa chừng thì thà thiếu một email còn hơn gửi trùng.
    EmployerNotificationPreference.objects.bulk_create(
        [
            EmployerNotificationPreference(recipient_id=pk, reminder_digest_sent_at=now)
            for pk in pending
        ],
        update_conflicts=True,
        unique_fields=['recipient'],
        update_fields=['reminder_digest_sent_at', 'updated_at'],
    )
    jobs = _job_summaries({key for keys in pending.values() for key in keys}, now)
    # Nhận diện và người gửi không theo ngôn ngữ: đọc một lần cho cả lượt.
    brand, sender = email_brand_context(), email_sender()
    sent = 0
    for recipient in get_user_model().objects.filter(pk__in=pending).order_by('pk'):
        recipient_jobs = sorted(
            (jobs[key] for key in pending[recipient.pk] if key in jobs),
            key=lambda item: (item['deadline'] is None, item['deadline'] or now, item['job'].title),
        )
        if recipient_jobs and recipient.email and is_account_accessible(recipient):
            sent += _send_digest(recipient, recipient_jobs, brand=brand, sender=sender)
    return sent


def _job_summaries(job_public_ids, now):
    """Việc còn tồn của từng tin lúc gửi; tin đã xử lý xong không có mặt."""
    jobs = {
        job.pk: job
        for job in Job.objects.filter(public_id__in=job_public_ids).select_related('company')
    }
    cutoff = now - interview_decision_reminder_delay()
    awaiting_result = dict(
        Application.objects.filter(
            Q(interview_ended_at__lte=cutoff)
            | Q(interview_ended_at__isnull=True, interviewed_at__lte=cutoff),
            job_id__in=jobs,
            is_current=True,
            status=Application.Status.INTERVIEWED,
        )
        .order_by()
        .values('job_id')
        .annotate(total=Count('pk'))
        .values_list('job_id', 'total')
    )
    rejection = defaultdict(lambda: [0, None])
    for job_id, applied_at, floor, days in Application.objects.filter(
        job_id__in=jobs,
        job__auto_reject_stale_applications=True,
        is_current=True,
        status__in=Application.UNANSWERED_STATUSES,
        auto_rejection_reminder_sent_at__isnull=False,
    ).values_list('job_id', 'applied_at', 'auto_reject_due_floor', 'job__auto_reject_after_days'):
        due = applied_at + timedelta(days=days)
        due = max(due, floor) if floor else due
        entry = rejection[job_id]
        entry[0] += 1
        entry[1] = due if entry[1] is None else min(entry[1], due)
    summaries = {}
    for job_id, job in jobs.items():
        rejecting, deadline = rejection.get(job_id, (0, None))
        interviewed = awaiting_result.get(job_id, 0)
        if interviewed or rejecting:
            summaries[job.public_id] = {
                'job': job,
                'awaiting_result': interviewed,
                'auto_rejection': rejecting,
                'deadline': deadline,
            }
    return summaries


def _send_digest(recipient, jobs, *, brand, sender):
    base = settings.EMPLOYER_FRONTEND_URL.rstrip('/')
    with recipient_language(recipient):
        rows = []
        for item in jobs:
            job = item['job']
            lines = []
            if item['awaiting_result']:
                lines.append(
                    ngettext(
                        '%(count)s ứng viên chờ kết quả phỏng vấn',
                        '%(count)s ứng viên chờ kết quả phỏng vấn',
                        item['awaiting_result'],
                    )
                    % {'count': item['awaiting_result']}
                )
            if item['auto_rejection']:
                lines.append(
                    ngettext(
                        '%(count)s hồ sơ tự động chuyển “Không phù hợp” từ %(deadline)s',
                        '%(count)s hồ sơ tự động chuyển “Không phù hợp” từ %(deadline)s',
                        item['auto_rejection'],
                    )
                    % {
                        'count': item['auto_rejection'],
                        'deadline': f'{vietnam_now(item["deadline"]):%H:%M %d/%m/%Y}',
                    }
                )
            rows.append(
                {
                    'title': job.title,
                    'lines': lines,
                    'url': f'{base}{employer_app_path(f"/ho-so-ung-tuyen?job={job.public_id}")}',
                }
            )
        count = len(rows)
        title = ngettext(
            '%(count)s tin tuyển dụng có hồ sơ cần bạn xử lý',
            '%(count)s tin tuyển dụng có hồ sơ cần bạn xử lý',
            count,
        ) % {'count': count}
        context = {
            'brand': brand,
            'site_name': brand['site_name'],
            'title': title,
            'preheader': title,
            'company_name': jobs[0]['job'].company.company_name,
            'jobs': rows,
            'action_url': f'{base}{employer_app_path("/ho-so-ung-tuyen")}',
            'home_url': f'{base}{employer_app_path("/tong-quan")}',
            'header_label': _('Nhà tuyển dụng'),
            'email_settings_url': f'{base}{EMPLOYER_SETTINGS_PATH}',
        }
        return int(
            send_html_email(
                kind='recruiter_reminder_digest',
                priority=EmailPriority.BULK,
                subject=f'{title} · {brand["site_name"]}',
                text=render_email('applications/email/reminder_digest.txt', context),
                html=render_email('applications/email/reminder_digest.html', context),
                to=recipient.email,
                **sender,
            )
        )
