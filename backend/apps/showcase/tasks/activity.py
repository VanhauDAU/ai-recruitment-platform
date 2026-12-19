from celery import shared_task

from ..services import run_tick


@shared_task(name='apps.showcase.tasks.run_showcase_tick')
def run_showcase_tick():
    """Một nhịp hoạt động mô phỏng; không làm gì khi admin chưa bật."""
    return dict(run_tick())
