"""Signal của applications cho app khác lắng nghe (không import ngược vào applications)."""

from django.dispatch import Signal

application_closed = Signal()
