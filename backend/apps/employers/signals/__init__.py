"""Signal của employers; receivers của chính app ở ``receivers.py``."""

from django.dispatch import Signal

# NTD vừa rời công ty (bị gỡ hoặc admin gỡ liên kết). Kwargs: ``user``, ``company_id``.
recruiter_left_company = Signal()
