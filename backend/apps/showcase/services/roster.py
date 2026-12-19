"""Danh sách tài khoản nhà tuyển dụng theo công ty để giao cho người demo.

Tài khoản mô phỏng được đặt mật khẩu mới (chỉ trả về một lần cho người chạy lệnh, DB lưu
bản băm); tài khoản có hộp thư thật giữ nguyên mật khẩu, chỉ được liệt kê kèm ghi chú.
"""

from django.db import transaction
from django.utils import timezone

from apps.employers.models import CompanyPageEditorGrant, RecruiterProfile

from ..models import ShowcasePlannedCompany
from .accounts import showcase_users
from .companies import generate_password

REAL_ACCOUNT_NOTE = 'Hộp thư thật: đăng nhập bằng mật khẩu/Google hiện có (không đặt lại).'


def _page_editors():
    return set(
        CompanyPageEditorGrant.objects.filter(revoked_at__isnull=True).values_list(
            'recruiter_id', flat=True
        )
    )


@transaction.atomic
def employer_roster(*, reset_passwords):
    """Một dòng cho mỗi NTD đang thuộc công ty; ``reset_passwords`` đặt mật khẩu mới."""
    showcase_ids = set(showcase_users().values_list('pk', flat=True))
    editors = _page_editors()
    rows = []
    recruiters = (
        RecruiterProfile.objects.filter(company__isnull=False, user__is_deleted=False)
        .select_related('user', 'company')
        .order_by('company__company_name', 'company_role', 'user__full_name')
    )
    for recruiter in recruiters:
        user = recruiter.user
        is_showcase = user.pk in showcase_ids
        password = ''
        if is_showcase and reset_passwords:
            password = generate_password()
            user.set_password(password)
            user.save(update_fields=['password'])
        is_owner = recruiter.company_role == RecruiterProfile.CompanyRole.OWNER
        rows.append(
            {
                'company': recruiter.company.company_name,
                'company_slug': recruiter.company.slug,
                'company_is_showcase': recruiter.company.is_showcase,
                'full_name': user.full_name,
                'email': user.email,
                'password': password,
                'role': 'Chủ tài khoản công ty' if is_owner else 'Thành viên',
                'position_title': recruiter.position_title,
                'can_edit_page': is_owner or recruiter.pk in editors,
                'available_from': timezone.localtime(user.date_joined).isoformat(),
                'status': user.status,
                'note': '' if is_showcase else REAL_ACCOUNT_NOTE,
            }
        )
    return rows


def planned_roster(planned):
    """Dòng cho các công ty đã lên lịch (``planned``: ``[(plan, {email: mật khẩu})]``)."""
    rows = []
    for plan, passwords in planned:
        rows.extend(_plan_rows(plan, passwords))
    return rows


def _plan_rows(plan, passwords):
    spec = plan.spec
    return [
        {
            'company': spec['company_name'],
            'company_slug': '',
            'company_is_showcase': True,
            'full_name': item['full_name'],
            'email': item['email'],
            'password': passwords.get(item['email'], ''),
            'role': 'Chủ tài khoản công ty' if item['role'] == 'owner' else 'Thành viên',
            'position_title': item['title'],
            'can_edit_page': item['role'] == 'owner',
            'available_from': timezone.localtime(plan.scheduled_at).isoformat(),
            'status': 'scheduled',
            'note': 'Tài khoản được tạo tự động vào giờ ở cột "Đăng nhập được từ".',
        }
        for item in spec['recruiters']
    ]


def pending_plans():
    return ShowcasePlannedCompany.objects.filter(company__isnull=True)
