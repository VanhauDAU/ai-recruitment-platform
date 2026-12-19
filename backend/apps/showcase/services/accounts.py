"""Tài khoản mô phỏng: nhận diện bằng tên miền email, không bao giờ là người dùng thật.

Một tài khoản là mô phỏng khi email thuộc ``SHOWCASE_EMAIL_DOMAIN`` (hộp thư không có
thật, ``send_html_email`` bỏ qua) hoặc tên miền dành riêng (``@demo.local``,
``*.invalid``…) của các đợt seed trước. Mọi truy vấn chọn người để "hành động thay"
đều đi qua ``showcase_users`` nên không chạm tài khoản Gmail/thật.
"""

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from apps.accounts.models import User
from common.email.backend import RESERVED_DOMAINS, RESERVED_TLDS

from ..domain.people import strip_accents

# Tài khoản seed cũ dùng email cố định của các bộ CV tổng hợp (đối sánh AI): không dùng
# làm diễn viên để không làm bẩn tập đánh giá.
EXCLUDED_DOMAINS = ('synthetic.procv.test',)


def showcase_domain():
    return settings.SHOWCASE_EMAIL_DOMAIN


def showcase_email_filter(prefix=''):
    """``Q`` chọn email mô phỏng; ``prefix`` vd ``'candidate__'`` khi lọc qua quan hệ."""
    field = f'{prefix}email__iendswith'
    query = Q(**{field: f'@{showcase_domain()}'})
    for tld in RESERVED_TLDS:
        query |= Q(**{field: f'.{tld}'})
    for domain in RESERVED_DOMAINS:
        query |= Q(**{field: f'@{domain}'})
    for domain in EXCLUDED_DOMAINS:
        query &= ~Q(**{field: f'@{domain}'})
    return query


def showcase_users(role=None):
    users = User.objects.filter(
        showcase_email_filter(),
        is_active=True,
        is_deleted=False,
        status=User.Status.ACTIVE,
    )
    return users.filter(role=role) if role else users


def is_showcase_user(user):
    return showcase_users().filter(pk=user.pk).exists()


def unique_email(handle):
    """``handle@SHOWCASE_EMAIL_DOMAIN`` chưa ai dùng (thêm số khi trùng)."""
    local = strip_accents(handle).lower().replace(' ', '')
    domain = showcase_domain()
    candidate = f'{local}@{domain}'
    suffix = 1
    while User.objects.filter(email__iexact=candidate).exists():
        suffix += 1
        candidate = f'{local}{suffix}@{domain}'
    return candidate


def create_showcase_user(person, *, role, joined_at=None):
    """Tài khoản đã xác minh email, mật khẩu không dùng được (không ai đăng nhập vào)."""
    user = User.objects.create_user(
        email=unique_email(person.email_handle),
        password=None,
        role=role,
        full_name=person.full_name,
        status=User.Status.ACTIVE,
    )
    user.email_verified = True
    user.phone = person.phone
    user.date_joined = joined_at or timezone.now()
    user.save(update_fields=['email_verified', 'phone', 'date_joined'])
    return user
