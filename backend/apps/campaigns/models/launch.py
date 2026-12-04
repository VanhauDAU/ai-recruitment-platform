from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy

from .campaign import RecruitmentCampaign


class CampaignLaunchPlan(models.Model):
    """What a campaign will do when it goes live, now or on its start date.

    A scheduled activation runs without the recruiter at the keyboard, so the
    responsibility statement they accepted when scheduling is kept here and
    re-checked against the version in force on the day.
    """

    campaign = models.OneToOneField(
        'campaigns.RecruitmentCampaign',
        on_delete=models.CASCADE,
        related_name='launch_plan',
    )
    accepted_statement_version = models.CharField(max_length=20, blank=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='+',
    )
    last_error = models.JSONField(default=dict, blank=True)
    last_error_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'launch:{self.campaign_id}'


class CampaignLaunchJobManager(models.Manager):
    def follow_job_campaign(self, job, *, previous_campaign_id=None):
        """Keep launch plans in step when a job joins or leaves a campaign.

        A draft written for (or moved into) a campaign that has not gone live yet
        is meant to be published by its launch, so it joins that plan; leaving a
        campaign drops the job from the old plan. Saving a job that stays put
        changes nothing, so a draft the recruiter took out of the plan stays out.
        The caller holds the job and campaign locks.
        """
        if previous_campaign_id == job.campaign_id:
            return
        if previous_campaign_id:
            self.filter(job=job, plan__campaign_id=previous_campaign_id).delete()
        campaign = job.campaign
        if (
            job.status != job.Status.DRAFT
            or campaign is None
            or campaign.status not in RecruitmentCampaign.LAUNCHABLE_STATUSES
        ):
            return
        plan, _created = CampaignLaunchPlan.objects.get_or_create(campaign=campaign)
        self.get_or_create(plan=plan, job=job, defaults={'action': self.model.Action.PUBLISH})


class CampaignLaunchJob(models.Model):
    """One job the launch will publish (a campaign draft) or attach (already public)."""

    class Action(models.TextChoices):
        PUBLISH = 'publish', gettext_lazy('Đăng tin nháp')
        ATTACH = 'attach', gettext_lazy('Gắn tin đang hiển thị')

    plan = models.ForeignKey(
        CampaignLaunchPlan, on_delete=models.CASCADE, related_name='jobs', db_index=False
    )
    job = models.ForeignKey(
        'jobs.Job', on_delete=models.CASCADE, related_name='campaign_launch_entries'
    )
    action = models.CharField(max_length=10, choices=Action.choices)

    objects = CampaignLaunchJobManager()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['plan', 'job'], name='camp_launch_job_unique'),
        ]

    def __str__(self):
        return f'{self.plan_id}:{self.action}:{self.job_id}'
