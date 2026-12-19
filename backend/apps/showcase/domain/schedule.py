"""Nhịp hoạt động trong ngày: tick 10 phút một lần từ 7h đến 22h59 giờ Việt Nam.

Mục tiêu theo ngày (admin chỉnh) được rải theo trọng số giờ: sáng giờ hành chính NTD
xử lý hồ sơ nhiều, tối ứng viên nộp và nhắn nhiều.
"""

from dataclasses import dataclass

TICK_MINUTES = 10
FIRST_HOUR = 7
LAST_HOUR = 22  # tick cuối 22:50

# Trọng số theo giờ cho phía ứng viên (đăng ký, nộp hồ sơ, nhắn hỏi).
CANDIDATE_HOURS = {
    7: 3, 8: 5, 9: 6, 10: 6, 11: 6, 12: 8, 13: 5, 14: 5, 15: 5, 16: 5,
    17: 6, 18: 7, 19: 9, 20: 10, 21: 9, 22: 6,
}  # fmt: skip
# Trọng số theo giờ cho phía nhà tuyển dụng (đăng tin, xem hồ sơ, mời phỏng vấn).
RECRUITER_HOURS = {
    7: 1, 8: 7, 9: 10, 10: 10, 11: 9, 12: 3, 13: 6, 14: 9, 15: 9, 16: 8,
    17: 6, 18: 2, 19: 1, 20: 1, 21: 1, 22: 0,
}  # fmt: skip
# Bài blog chỉ lên buổi sáng như lịch biên tập.
EDITORIAL_HOURS = {8: 4, 9: 5, 10: 3, 11: 1}

# Cuối tuần NTD gần như nghỉ, ứng viên vẫn hoạt động.
WEEKEND_RECRUITER_FACTOR = 0.15
WEEKEND_CANDIDATE_FACTOR = 0.8


@dataclass(frozen=True)
class DailyTargets:
    companies_per_week: float = 3
    jobs: float = 8
    candidates: float = 18
    applications: float = 40
    recruiter_actions: float = 90
    candidate_messages: float = 6
    blog_posts_per_week: float = 4


def tick_share(hour, weights, *, weekend=False, weekend_factor=1.0):
    """Phần của một tick (10 phút) trong mục tiêu ngày theo trọng số giờ."""
    total = sum(weights.values())
    if not total or hour not in weights:
        return 0.0
    ticks_per_hour = 60 // TICK_MINUTES
    share = weights[hour] / total / ticks_per_hour
    return share * (weekend_factor if weekend else 1.0)


def draw_count(rnd, expected):
    """Số nguyên ngẫu nhiên có kỳ vọng ``expected`` (phần lẻ là xác suất cộng thêm một)."""
    if expected <= 0:
        return 0
    whole = int(expected)
    return whole + (1 if rnd.random() < expected - whole else 0)
