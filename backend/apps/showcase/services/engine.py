"""Một nhịp (10 phút) hoạt động mô phỏng: rải mục tiêu ngày theo giờ và gọi từng hành động.

Bật/tắt và số lượng mỗi ngày do admin chỉnh ở Cấu hình hệ thống → Vận hành → Dữ liệu mô
phỏng. Mỗi hành động chạy độc lập: một lỗi chỉ được ghi log, không làm dừng cả nhịp.
"""

import logging
import random
from collections import Counter

from django.utils import timezone

from apps.sitecontent.selectors import get_bool_setting, get_int_setting
from common.vietnam_time import vietnam_now

from ..domain.schedule import (
    CANDIDATE_HOURS,
    EDITORIAL_HOURS,
    FIRST_HOUR,
    LAST_HOUR,
    RECRUITER_HOURS,
    WEEKEND_CANDIDATE_FACTOR,
    WEEKEND_RECRUITER_FACTOR,
    DailyTargets,
    draw_count,
    tick_share,
)
from .blog import publish_next_post
from .candidates import create_showcase_candidate
from .companies import create_showcase_company, has_pending_plans, materialize_due_plans
from .jobs import bump_engagement, companies_needing_jobs, post_job
from .pipeline import (
    ask_questions,
    recruiter_actions,
    reply_to_recruiters,
    respond_to_invitations,
    submit_application,
    withdraw_some,
)

logger = logging.getLogger(__name__)
ENABLED_KEY = 'showcase_activity_enabled'


def activity_enabled():
    return get_bool_setting(ENABLED_KEY, False)


def daily_targets():
    defaults = DailyTargets()
    return DailyTargets(
        companies_per_week=get_int_setting(
            'showcase_weekly_companies', defaults.companies_per_week
        ),
        jobs=get_int_setting('showcase_daily_jobs', defaults.jobs),
        candidates=get_int_setting('showcase_daily_candidates', defaults.candidates),
        applications=get_int_setting('showcase_daily_applications', defaults.applications),
        recruiter_actions=get_int_setting(
            'showcase_daily_recruiter_actions', defaults.recruiter_actions
        ),
        candidate_messages=defaults.candidate_messages,
        blog_posts_per_week=get_int_setting(
            'showcase_weekly_blog_posts', defaults.blog_posts_per_week
        ),
    )


def _safely(stats, key, func, *args, **kwargs):
    try:
        result = func(*args, **kwargs)
    except Exception:  # noqa: BLE001 — một hành động lỗi không được làm hỏng cả nhịp
        logger.exception('showcase: hành động %s lỗi', key)
        stats['errors'] += 1
        return None
    if isinstance(result, int) and not isinstance(result, bool):
        stats[key] += result
    elif isinstance(result, list):
        stats[key] += len(result)
    elif result is not None:
        stats[key] += 1
    return result


def _activity(hour, weights):
    peak = max(weights.values())
    return weights.get(hour, 0) / peak if peak else 0


def run_tick(*, now=None, rnd=None, force=False, targets=None):
    """Chạy một nhịp; trả ``Counter`` số việc đã làm theo loại."""
    stats = Counter()
    if not force and not activity_enabled():
        return stats
    now = now or timezone.now()
    local = vietnam_now(now)
    if not FIRST_HOUR <= local.hour <= LAST_HOUR:
        return stats
    rnd = rnd or random.Random()
    targets = targets or daily_targets()
    weekend = local.weekday() >= 5
    hour = local.hour
    candidate_share = tick_share(
        hour, CANDIDATE_HOURS, weekend=weekend, weekend_factor=WEEKEND_CANDIDATE_FACTOR
    )
    recruiter_share = tick_share(
        hour, RECRUITER_HOURS, weekend=weekend, weekend_factor=WEEKEND_RECRUITER_FACTOR
    )
    ticks_per_day = 1 / max(candidate_share, 1e-9) if candidate_share else 0

    # Nhà tuyển dụng: công ty mới (theo lịch đã lên, hoặc ngẫu nhiên khi không có lịch) kèm
    # vài tin đầu tiên; tin mới; xử lý hồ sơ.
    new_companies = _safely(stats, 'planned_companies', materialize_due_plans, rnd, now=now) or []
    if not has_pending_plans(now):
        for _ in range(draw_count(rnd, targets.companies_per_week / 7 * recruiter_share)):
            company = _safely(stats, 'companies', create_showcase_company, rnd, now=now)
            new_companies += [company] if company else []
    for company in new_companies:
        for _ in range(rnd.randint(2, 4)):
            _safely(stats, 'jobs', post_job, rnd, company, now=now)
    for _ in range(draw_count(rnd, targets.jobs * recruiter_share)):
        companies = companies_needing_jobs(limit=15)
        if companies:
            _safely(stats, 'jobs', post_job, rnd, rnd.choice(companies), now=now)
    actions = draw_count(rnd, targets.recruiter_actions * recruiter_share)
    if actions:
        _safely(stats, 'recruiter_actions', recruiter_actions, rnd, actions, now=now)

    # Ứng viên: đăng ký mới, nộp hồ sơ, trả lời lời mời và tin nhắn, hỏi thêm.
    for _ in range(draw_count(rnd, targets.candidates * candidate_share)):
        _safely(stats, 'candidates', create_showcase_candidate, rnd, now=now)
    for _ in range(draw_count(rnd, targets.applications * candidate_share)):
        _safely(stats, 'applications', submit_application, rnd, now=now)
    responsiveness = max(1, round(4 * _activity(hour, CANDIDATE_HOURS)))
    _safely(stats, 'interview_responses', respond_to_invitations, rnd, responsiveness, now=now)
    _safely(stats, 'candidate_replies', reply_to_recruiters, rnd, responsiveness, now=now)
    questions = draw_count(rnd, targets.candidate_messages * candidate_share)
    if questions:
        _safely(stats, 'candidate_questions', ask_questions, rnd, questions, now=now)
    if ticks_per_day and rnd.random() < 0.6 / ticks_per_day:
        _safely(stats, 'withdrawals', withdraw_some, rnd, now=now)

    # Biên tập: bài viết buổi sáng ngày thường; lượt xem tin tăng dần.
    if not weekend:
        posts = draw_count(rnd, targets.blog_posts_per_week / 5 * tick_share(hour, EDITORIAL_HOURS))
        for _ in range(posts):
            _safely(stats, 'blog_posts', publish_next_post, rnd, now=now)
    _safely(stats, 'job_views', bump_engagement, rnd, jobs=rnd.randint(3, 10))
    if stats:
        logger.info('showcase tick %s: %s', local.strftime('%Y-%m-%d %H:%M'), dict(stats))
    return stats
