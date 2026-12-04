from django.db import models

from .core import Job


class JobSkill(models.Model):
    """Skills required by a job posting (DB doc section 2.13)."""

    class Importance(models.TextChoices):
        REQUIRED = 'required', 'Required'
        PREFERRED = 'preferred', 'Preferred'

    job = models.ForeignKey(
        Job, on_delete=models.CASCADE, related_name='job_skills', db_index=False
    )
    skill = models.ForeignKey('skills.Skill', on_delete=models.CASCADE, related_name='job_skills')
    importance = models.CharField(
        max_length=50, choices=Importance.choices, default=Importance.REQUIRED
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['job', 'skill'], name='uq_job_skills_job_skill'),
        ]

    def __str__(self):
        return f'{self.job_id} - {self.skill.name}'
