"""Vận hành hoạt động mô phỏng trên một môi trường.

    python manage.py showcase status
    python manage.py showcase tick --force            # chạy ngay một nhịp
    python manage.py showcase naturalize [--apply]     # đổi tên thương hiệu thật, bỏ dấu vết demo
    python manage.py showcase roster --reset-passwords --plan-days 30 --output /tmp/roster.json

``roster`` ghi JSON chứa mật khẩu gốc ra ``--output`` (không in ra màn hình); người chạy
lệnh tự chuyển thành bảng tính rồi xóa tệp.
"""

import json
import random
from dataclasses import fields, replace
from datetime import datetime, time, timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.blog.models import Post
from apps.employers.models import Company
from apps.jobs.models import Job
from common.vietnam_time import VIETNAM_TZ

from ...models import ShowcasePlannedCompany
from ...services import (
    activity_enabled,
    daily_targets,
    employer_roster,
    naturalize,
    planned_roster,
    remaining_posts,
    run_tick,
    schedule_companies,
)
from ...services.accounts import showcase_users


def plan_slots(rnd, *, days, per_week, start):
    """Mốc giờ hành chính các ngày thường trong ``days`` ngày tới, trung bình ``per_week``/tuần."""
    slots = []
    for offset in range(1, days + 1):
        day = start + timedelta(days=offset)
        if day.weekday() >= 5 or rnd.random() >= per_week / 5:
            continue
        minute = rnd.randrange(8 * 60 + 30, 16 * 60 + 30, 5)
        slots.append(datetime.combine(day, time(minute // 60, minute % 60), tzinfo=VIETNAM_TZ))
    return slots


class Command(BaseCommand):
    help = 'Hoạt động mô phỏng: status | tick | naturalize | roster.'

    def add_arguments(self, parser):
        parser.add_argument('action', choices=('status', 'tick', 'naturalize', 'roster'))
        parser.add_argument(
            '--force', action='store_true', help='tick: chạy kể cả khi admin chưa bật'
        )
        parser.add_argument('--apply', action='store_true', help='naturalize: ghi thay đổi')
        parser.add_argument('--reset-passwords', action='store_true')
        parser.add_argument('--plan-days', type=int, default=0)
        parser.add_argument('--per-week', type=float, default=3)
        parser.add_argument('--output', help='roster: đường dẫn tệp JSON đầu ra')
        parser.add_argument('--seed', type=int, default=None)
        parser.add_argument(
            '--boost', type=float, default=1, help='tick: nhân mục tiêu (chạy thử / bù ngày)'
        )

    def handle(self, *args, **options):
        rnd = random.Random(options['seed'])
        action = options['action']
        if action == 'status':
            return self._status()
        if action == 'tick':
            base = daily_targets()
            targets = replace(
                base,
                **{
                    field.name: getattr(base, field.name) * options['boost']
                    for field in fields(base)
                },
            )
            stats = run_tick(force=options['force'], rnd=rnd, targets=targets)
            self.stdout.write(json.dumps(dict(stats), ensure_ascii=False))
            return None
        if action == 'naturalize':
            report = naturalize(rnd, today=timezone.localdate(), apply=options['apply'])
            renamed = report.pop('renamed_accounts')
            report['renamed_accounts'] = len(renamed)
            self.stdout.write(json.dumps(report, ensure_ascii=False, indent=2))
            if not options['apply']:
                self.stdout.write('Xem trước. Chạy lại với --apply để ghi.')
            return None
        return self._roster(rnd, options)

    def _status(self):
        plans = ShowcasePlannedCompany.objects.filter(company__isnull=True)
        lines = {
            'enabled': activity_enabled(),
            'showcase_companies': Company.objects.filter(is_showcase=True).count(),
            'active_showcase_jobs': Job.objects.filter(
                company__is_showcase=True, status=Job.Status.ACTIVE
            ).count(),
            'showcase_accounts': showcase_users().count(),
            'planned_companies': plans.count(),
            'next_plan': plans.values_list('scheduled_at', flat=True).first(),
            'blog_posts_left': remaining_posts(),
            'blog_posts_total': Post.objects.count(),
        }
        self.stdout.write(json.dumps(lines, ensure_ascii=False, indent=2, default=str))

    def _roster(self, rnd, options):
        output = options['output']
        if not output:
            raise CommandError('Cần --output (tệp JSON chứa mật khẩu, không in ra màn hình).')
        with transaction.atomic():
            rows = employer_roster(reset_passwords=options['reset_passwords'])
            planned = []
            if options['plan_days']:
                slots = plan_slots(
                    rnd,
                    days=options['plan_days'],
                    per_week=options['per_week'],
                    start=timezone.localdate(),
                )
                planned = schedule_companies(rnd, slots)
            rows += planned_roster(planned)
        with open(output, 'w', encoding='utf-8') as handle:
            json.dump(rows, handle, ensure_ascii=False, indent=1)
        self.stdout.write(
            self.style.SUCCESS(
                f'Đã ghi {len(rows)} dòng ({len(planned)} công ty lên lịch) vào {output}.'
            )
        )
