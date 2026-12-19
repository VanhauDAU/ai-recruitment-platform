import uuid

from django.conf import settings
from django.db import models


class CityProfile(models.Model):
    """Private game save. This is separate from the candidate's recruiting profile."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='city_profile'
    )
    player_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    progress = models.JSONField(default=dict, blank=True)
    version = models.PositiveBigIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return str(self.player_id)
