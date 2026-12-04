# Link chấm cá nhân cho đồng nghiệp và phiếu Sàng lọc của người phụ trách (ADR-0043).

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('applications', '0011_interview_round_reviews'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='applicationreviewlink',
            name='recipient',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='application_review_links',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddConstraint(
            model_name='applicationreview',
            constraint=models.UniqueConstraint(
                condition=models.Q(('interview__isnull', True), ('source', 'member')),
                fields=('application', 'author'),
                name='uniq_screening_member_review',
            ),
        ),
    ]
