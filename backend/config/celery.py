"""Celery application for background jobs."""

import os

from celery import Celery
from django.core.exceptions import ImproperlyConfigured

if not os.environ.get('DJANGO_SETTINGS_MODULE'):
    raise ImproperlyConfigured(
        'Thiếu DJANGO_SETTINGS_MODULE (config.settings.production | development | test).',
    )

app = Celery('config')
app.config_from_object('django.conf:settings', namespace='CELERY')
app.autodiscover_tasks()
