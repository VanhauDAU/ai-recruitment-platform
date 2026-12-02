from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from apps.accounts.models import User
from apps.campaigns.models import RecruitmentCampaign
from apps.campaigns.signals import campaign_status_changed
from apps.employers.models import (
    Company,
    CompanyPinnedJob,
    EmployerVerificationCase,
    RecruiterProfile,
)
from apps.jobs.domain.listing import PUBLIC_JOB_LIST_CACHE
from apps.jobs.models import Job, JobCategoryAssignment, JobLocation, JobSkill
from apps.jobs.services import close_campaign_jobs
from apps.sitecontent.models import SiteSetting
from common.api.caching import bump_public_cache_version

# Mọi model quyết định tin nào hiện trên danh sách công khai và tin hiện ra sao: tin và
# phần đi kèm, công ty, NTD (khóa tài khoản, xác thực, DPA), chiến dịch, cấu hình (ngưỡng
# "Sắp hết hạn"). Ghi vào một trong số này là danh sách cache hết hiệu lực ngay.
PUBLIC_JOB_LIST_SOURCES = (
    Job, JobLocation, JobSkill, JobCategoryAssignment, CompanyPinnedJob, Company,
    RecruiterProfile, EmployerVerificationCase, RecruitmentCampaign, User, SiteSetting,
)  # fmt: skip


@receiver(campaign_status_changed)
def close_jobs_of_ended_campaign(sender, campaign, actor, **kwargs):
    """A completed or cancelled campaign stops recruiting: its jobs close with it."""
    if campaign.status in RecruitmentCampaign.TERMINAL_STATUSES:
        close_campaign_jobs(campaign, user=actor)


def invalidate_public_job_list(sender, **kwargs):
    bump_public_cache_version(PUBLIC_JOB_LIST_CACHE)


for _model in PUBLIC_JOB_LIST_SOURCES:
    post_save.connect(
        invalidate_public_job_list, sender=_model, dispatch_uid=f'public-jobs-{_model.__name__}'
    )
    post_delete.connect(
        invalidate_public_job_list, sender=_model, dispatch_uid=f'public-jobs-del-{_model.__name__}'
    )
