"""Signal công khai của campaigns; receiver nằm ở ``receivers``."""

from django.dispatch import Signal

campaign_status_changed = Signal()

social_post_due = Signal()
