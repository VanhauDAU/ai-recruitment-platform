# Kết thúc sớm và đánh giá theo vòng phỏng vấn (chỉ thêm cột, không phá dữ liệu).

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ('applications', '0010_db_cleanup'),
        ('messaging', '0009_interview_end_and_reviews'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name='applicationreview',
            name='author',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='+',
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name='applicationreview',
            name='interview',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='reviews',
                to='messaging.interviewappointment',
            ),
        ),
        migrations.AddField(
            model_name='applicationreview',
            name='reviewer_name',
            field=models.CharField(blank=True, max_length=120),
        ),
        migrations.AddField(
            model_name='applicationreview',
            name='source',
            field=models.CharField(
                choices=[
                    ('link', 'Link đánh giá'),
                    ('member', 'Thành viên'),
                    ('proxy', 'HR nhập thay'),
                ],
                default='link',
                max_length=10,
            ),
        ),
        migrations.AddField(
            model_name='applicationreviewlink',
            name='email',
            field=models.EmailField(blank=True, max_length=254),
        ),
        migrations.AddField(
            model_name='applicationreviewlink',
            name='emailed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='applicationreviewlink',
            name='interview',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='review_links',
                to='messaging.interviewappointment',
            ),
        ),
        migrations.AddField(
            model_name='applicationreviewlink',
            name='reminded_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='applicationreviewlink',
            name='token_nonce',
            field=models.CharField(blank=True, editable=False, max_length=64),
        ),
        migrations.AlterField(
            model_name='applicationreview',
            name='link',
            field=models.OneToOneField(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name='review',
                to='applications.applicationreviewlink',
            ),
        ),
        migrations.AddConstraint(
            model_name='applicationreview',
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(('author__isnull', True), ('link__isnull', False), ('source', 'link')),
                    models.Q(
                        ('author__isnull', False), ('link__isnull', True), ('source', 'member')
                    ),
                    models.Q(
                        ('author__isnull', False),
                        ('link__isnull', True),
                        ('source', 'proxy'),
                        models.Q(('reviewer_name', ''), _negated=True),
                    ),
                    _connector='OR',
                ),
                name='chk_application_review_source',
            ),
        ),
        migrations.AddConstraint(
            model_name='applicationreview',
            constraint=models.UniqueConstraint(
                condition=models.Q(('source', 'member')),
                fields=('interview', 'author'),
                name='uniq_interview_member_review',
            ),
        ),
    ]
