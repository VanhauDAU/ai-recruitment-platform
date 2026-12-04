"""Signal của applications cho app khác lắng nghe (không import ngược vào applications)."""

from django.dispatch import Signal

# Hồ sơ vừa rút hoặc vừa có kết quả. Kwargs: ``application``, ``delay`` (timedelta: cửa sổ
# hoàn tác còn lại trước khi quyết định chốt; 0 khi ứng viên tự rút).
application_closed = Signal()
