"""Khối phân tích của bảng điều khiển admin: thị trường việc làm, hành vi và tương tác.

Mỗi hàm nhận ``window`` của ``admin_dashboard._window`` và chạy một số câu truy vấn
gộp cố định, không lặp theo bản ghi, để chi phí trang không lớn dần theo dữ liệu.
"""

from django.db.models import (
    Case,
    Count,
    DecimalField,
    F,
    Q,
    Sum,
    Value,
    When,
)
from django.db.models.functions import Coalesce, ExtractHour, ExtractIsoWeekDay

from apps.accounts.models import User
from apps.applications.models import Application
from apps.cvs.models import UserCv
from apps.employers.models import Company
from apps.jobs.models import Job, JobEngagementDaily, JobLocation, JobState
from apps.jobs.models import job_effective_state_expression as effective_state
from apps.locations.models import Location
from apps.messaging.models import InterviewAppointment, Message
from common.vietnam_time import VIETNAM_TZ

TOP_LOCATION_LIMIT = 8
TOP_COMPANY_LIMIT = 5
MILLION = 1_000_000
# Mức lương tháng (VND) đại diện cho một tin: điểm giữa khoảng, hoặc mốc duy nhất
# với "từ"/"đến"/"cố định". Cận trên không gồm chính nó, khớp bộ lọc lương trang chủ.
SALARY_BANDS = (
    ('u10', 10 * MILLION),
    ('10-15', 15 * MILLION),
    ('15-20', 20 * MILLION),
    ('20-30', 30 * MILLION),
    ('30-50', 50 * MILLION),
    ('o50', None),
)


def _active_jobs():
    return Job.objects.alias(effective_state=effective_state()).filter(
        effective_state=JobState.ACTIVE
    )


def _period(field, window, previous=False):
    if previous:
        return Q(**{f'{field}__gte': window['previous_start'], f'{field}__lt': window['start']})
    return Q(**{f'{field}__gte': window['start']})


def _compare(queryset, field, window):
    return queryset.aggregate(
        current=Count('id', filter=_period(field, window)),
        previous=Count('id', filter=_period(field, window, previous=True)),
    )


def job_views(window):
    """Lượt xem trang tin, kỳ này và kỳ trước (bảng đếm theo ngày)."""
    zero = Value(0)
    return JobEngagementDaily.objects.aggregate(
        current=Coalesce(Sum('view_count', filter=Q(date__gte=window['start_day'])), zero),
        previous=Coalesce(
            Sum(
                'view_count',
                filter=Q(date__gte=window['previous_start_day'], date__lt=window['start_day']),
            ),
            zero,
        ),
    )


def daily_job_views(window):
    """``{ngày: lượt xem}`` từ đầu kỳ trước tới hôm nay."""
    return dict(
        JobEngagementDaily.objects.filter(date__gte=window['previous_start_day'])
        .values('date')
        .annotate(total=Sum('view_count'))
        .order_by()
        .values_list('date', 'total')
    )


def engagement(window):
    """Mức dùng sản phẩm trong kỳ so với kỳ trước, và số người đăng nhập trong kỳ."""
    logged_in = User.objects.filter(is_deleted=False, last_login__gte=window['start']).aggregate(
        candidates=Count('id', filter=Q(role=User.Role.CANDIDATE)),
        employers=Count('id', filter=Q(role=User.Role.EMPLOYER)),
    )
    return {
        # ``last_login`` chỉ giữ lần gần nhất nên không dựng lại được kỳ trước.
        'active_users': logged_in,
        'cvs_created': _compare(UserCv.objects.all(), 'created_at', window),
        'messages': _compare(
            Message.objects.exclude(kind=Message.Kind.SYSTEM), 'created_at', window
        ),
        'interviews': _compare(InterviewAppointment.objects.all(), 'created_at', window),
    }


def _salary_value():
    """Mức lương đại diện của tin, ``None`` khi thỏa thuận hoặc thiếu số."""
    money = DecimalField(max_digits=14, decimal_places=2)
    types = Job.SalaryType
    return Case(
        When(
            salary_type=types.RANGE,
            salary_min__isnull=False,
            salary_max__isnull=False,
            then=(F('salary_min') + F('salary_max')) / 2,
        ),
        When(salary_type__in=[types.FIXED, types.FROM], then=Coalesce('salary_min', 'salary_max')),
        When(salary_type=types.UP_TO, then=Coalesce('salary_max', 'salary_min')),
        default=Value(None),
        output_field=money,
    )


def _salary_bands(active):
    filters = {}
    lower = None
    for key, upper in SALARY_BANDS:
        band = Q(salary_value__isnull=False)
        if lower is not None:
            band &= Q(salary_value__gte=lower)
        if upper is not None:
            band &= Q(salary_value__lt=upper)
        filters[key] = Count('id', filter=band)
        lower = upper
    counts = (
        active.filter(currency=Job.Currency.VND)
        .alias(salary_value=_salary_value())
        .aggregate(**filters, negotiable=Count('id', filter=Q(salary_value__isnull=True)))
    )
    keys = [key for key, _ in SALARY_BANDS] + ['negotiable']
    return [{'key': key, 'count': counts[key]} for key in keys]


def _distribution(active, field, choices):
    counts = dict(
        active.values(field).annotate(total=Count('id')).order_by().values_list(field, 'total')
    )
    return [{'key': key, 'count': counts.get(key, 0)} for key in choices if counts.get(key)]


def _top_locations(active, window):
    """Tỉnh/thành có nhiều tin đang tuyển nhất; nơi làm việc cấp phường quy về tỉnh."""
    is_province = Q(location__level=Location.Level.PROVINCE)
    rows = (
        JobLocation.objects.filter(job__in=active.values('id'))
        .annotate(
            province_id=Case(
                When(is_province, then=F('location_id')), default=F('location__parent_id')
            ),
            name=Case(
                When(is_province, then=F('location__name')), default=F('location__parent__name')
            ),
        )
        .exclude(province_id=None)
        .values('province_id', 'name')
        .annotate(
            active_jobs=Count('job', distinct=True),
            applications=Count(
                'job__applications',
                filter=Q(
                    job__applications__is_current=True,
                    job__applications__applied_at__gte=window['start'],
                ),
                distinct=True,
            ),
        )
        .order_by('-active_jobs', '-applications', 'name')
        .values('name', 'active_jobs', 'applications')[:TOP_LOCATION_LIMIT]
    )
    return list(rows)


def market(window):
    """Cơ cấu tin đang tuyển: nơi làm việc, mức lương, kinh nghiệm, hình thức."""
    active = _active_jobs()
    return {
        'locations': _top_locations(active, window),
        'salary_bands': _salary_bands(active),
        'experience': _distribution(active, 'experience_years', Job.ExperienceYears.values),
        'work_types': _distribution(active, 'work_type', Job.WorkType.values),
        'employment_types': _distribution(active, 'employment_type', Job.EmploymentType.values),
    }


def application_hours(window):
    """Hồ sơ nộp trong kỳ theo thứ (1 = thứ Hai) và giờ, giờ Việt Nam; bỏ ô trống."""
    return list(
        Application.objects.filter(applied_at__gte=window['start'])
        .annotate(
            weekday=ExtractIsoWeekDay('applied_at', tzinfo=VIETNAM_TZ),
            hour=ExtractHour('applied_at', tzinfo=VIETNAM_TZ),
        )
        .values('weekday', 'hour')
        .annotate(count=Count('id'))
        .order_by('weekday', 'hour')
    )


def top_companies(window):
    """Công ty nhận nhiều hồ sơ nhất trong kỳ, kèm số tin đang tuyển."""
    in_period = Q(
        jobs__applications__is_current=True,
        jobs__applications__applied_at__gte=window['start'],
    )
    return list(
        Company.objects.annotate(
            applications=Count('jobs__applications', filter=in_period, distinct=True),
            active_jobs=Count(
                'jobs', filter=Q(jobs__in=_active_jobs().values('id')), distinct=True
            ),
        )
        .filter(applications__gt=0)
        .order_by('-applications', '-active_jobs', 'company_name')
        .values('public_id', 'company_name', 'logo_url', 'active_jobs', 'applications')[
            :TOP_COMPANY_LIMIT
        ]
    )
