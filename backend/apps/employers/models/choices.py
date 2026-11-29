from django.db import models
from django.utils.translation import gettext_lazy


class BudgetSource(models.TextChoices):
    COMPANY = 'company', gettext_lazy('Công ty')
    PERSONAL = 'personal', gettext_lazy('Cá nhân')
