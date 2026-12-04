"""Layout chung của mọi email: logo, header, chân thư liên hệ và chữ ký.

Email nào cũng render qua đây để cùng một nhận diện. Nội dung riêng nằm trong
template kế thừa ``emails/base.html``, hoặc trong các khối của
``emails/message.html`` khi email dựng từ Python (``render_message_email``).
"""

from urllib.parse import urlparse

from django.conf import settings
from django.template import Context
from django.template.loader import get_template, render_to_string
from django.utils.html import conditional_escape
from django.utils.safestring import mark_safe

from common.storage.media import absolute_media_url

from .settings import email_branding

# Outlook và nhiều ứng dụng thư không hiển thị WebP/SVG.
EMAIL_SAFE_IMAGE = ('.png', '.jpg', '.jpeg', '.gif')
DEFAULT_EMAIL_LOGO = '/images/logo/logo-email.png'
MESSAGE_TEMPLATE = 'emails/message.html'
SIGNATURE_TEMPLATE = 'emails/_signature.txt'


def _email_safe(path):
    return urlparse(path).path.lower().endswith(EMAIL_SAFE_IMAGE)


def email_brand_context():
    """Nhận diện cho header/footer; ``logo_url`` là URL tuyệt đối hiển thị được trong email.

    Ưu tiên "Logo trong email", rồi "Logo đầy đủ" nếu là PNG/JPG, cuối cùng logo mặc định.
    """
    branding = email_branding()
    configured = (branding.pop('email_logo_path'), branding.pop('logo_path'))
    logo = next((path for path in configured if path and _email_safe(path)), DEFAULT_EMAIL_LOGO)
    branding['logo_url'] = absolute_media_url(logo)
    return branding


def email_context(context=None):
    """Bổ sung ``brand``, ``site_name``, ``home_url``, ``home_host`` cho template email.

    ``home_url`` là trang chủ cổng của người nhận (logo và chân thư trỏ về đó);
    mặc định cổng ứng viên.
    """
    context = dict(context or {})
    brand = context.get('brand') or email_brand_context()
    home_url = context.get('home_url') or f'{settings.FRONTEND_URL.rstrip("/")}/'
    return {
        'site_name': brand['site_name'],
        **context,
        'brand': brand,
        'home_url': home_url,
        'home_host': urlparse(home_url).netloc,
    }


def _render(template, context):
    if template.endswith('.txt'):
        # Bản chữ thuần không escape HTML: link có "&" phải giữ nguyên để bấm được.
        return get_template(template).template.render(Context(context, autoescape=False))
    return render_to_string(template, context)


def render_email(template, context=None):
    """Render một template email (HTML hoặc .txt) với nhận diện chung."""
    return _render(template, email_context(context))


def render_message_email(text, **blocks):
    """``(text, html)`` của email dạng thư; các khối xem ``emails/message.html``.

    ``text`` là bản chữ thuần đã dịch, được nối thêm chữ ký liên hệ.
    """
    context = email_context(blocks)
    signature = _render(SIGNATURE_TEMPLATE, context)
    return f'{text.rstrip()}\n{signature}', _render(MESSAGE_TEMPLATE, context)


def interpolate_html(template, values):
    """``template % values`` với giá trị đã escape, để chuỗi dịch có thẻ ``<strong>`` render an toàn."""
    return mark_safe(template % {key: conditional_escape(value) for key, value in values.items()})
