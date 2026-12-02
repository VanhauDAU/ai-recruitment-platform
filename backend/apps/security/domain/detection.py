"""Ngưỡng của các luật phát hiện (đếm trên ``SecurityEvent`` trong cửa sổ trượt)."""

from dataclasses import dataclass
from datetime import timedelta


@dataclass(frozen=True)
class Threshold:
    count: int
    window: timedelta


BRUTE_FORCE_ACCOUNT = Threshold(10, timedelta(minutes=15))
# Một IP thử nhiều danh tính khác nhau: dấu hiệu dùng danh sách mật khẩu bị lộ.
CREDENTIAL_STUFFING = Threshold(20, timedelta(minutes=10))
# Nhiều lần sai toàn hệ thống từ nhiều IP: dò một mật khẩu phổ biến trên nhiều tài khoản.
PASSWORD_SPRAYING = Threshold(50, timedelta(minutes=5))
PASSWORD_SPRAYING_MIN_IPS = 10
ADMIN_PROBING = Threshold(20, timedelta(minutes=5))
# Sự kiện throttle đã gộp theo phút, nên 5 nghĩa là bị chặn ở 5 phút khác nhau.
THROTTLE_ABUSE = Threshold(5, timedelta(minutes=10))
MFA_BRUTE_FORCE = Threshold(10, timedelta(minutes=15))
PII_MASS_ACCESS = Threshold(100, timedelta(hours=1))
ADMIN_LOCATION_HISTORY = timedelta(days=30)
