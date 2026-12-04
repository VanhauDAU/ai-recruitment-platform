# Kết thúc sớm và đánh giá theo vòng phỏng vấn (chỉ thêm cột, không phá dữ liệu).

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('messaging', '0008_db_cleanup'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='interviewappointment',
            name='ended_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='interviewappointment',
            name='ended_by',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='+',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name='interviewappointment',
            name='evaluators',
            field=models.ManyToManyField(
                blank=True, related_name='interviews_to_evaluate', to=settings.AUTH_USER_MODEL
            ),
        ),
        migrations.AddField(
            model_name='interviewappointment',
            name='review_reminded_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='interviewappointment',
            name='review_requested_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
