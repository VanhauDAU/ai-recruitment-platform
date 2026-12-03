"""Gắn văn bản DLCN nộp trước khi có công ty vào công ty NTD đang liên kết.

Trước bản sửa, duyệt tham gia/tạo công ty không chuyển các tệp ``company=None``
sang công ty mới nên checklist báo thiếu văn bản dù NTD đã nộp. Chỉ xử lý hồ sơ
xác thực chưa gắn công ty hoặc đã gắn đúng công ty hiện tại, không đụng lịch sử
của công ty cũ.
"""

from django.db import migrations
from django.db.models import F, Q


def adopt(apps, schema_editor):
    RecruiterProfile = apps.get_model('employers', 'RecruiterProfile')
    EmployerVerificationCase = apps.get_model('employers', 'EmployerVerificationCase')
    CompanyDocument = apps.get_model('employers', 'CompanyDocument')
    stranded = CompanyDocument.objects.filter(company__isnull=True, update_request__isnull=True)
    owner_ids = set(stranded.exclude(recruiter=None).values_list('recruiter_id', flat=True)) | set(
        stranded.exclude(verification_case=None).values_list(
            'verification_case__recruiter_id', flat=True
        )
    )
    recruiters = RecruiterProfile.objects.filter(pk__in=owner_ids, company__isnull=False).filter(
        Q(verification_case__isnull=True)
        | Q(verification_case__company__isnull=True)
        | Q(verification_case__company=F('company'))
    )
    for recruiter in recruiters:
        EmployerVerificationCase.objects.filter(recruiter=recruiter, company__isnull=True).update(
            company_id=recruiter.company_id
        )
        stranded.filter(Q(recruiter=recruiter) | Q(verification_case__recruiter=recruiter)).update(
            company_id=recruiter.company_id
        )


class Migration(migrations.Migration):
    dependencies = [('employers', '0018_phoneotp_admin_review_channel')]

    operations = [migrations.RunPython(adopt, migrations.RunPython.noop)]
