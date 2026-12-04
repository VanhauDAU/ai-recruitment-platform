from django.db import migrations
from django.db.models import Q


def copy_recipient_email(apps, schema_editor):
    """Link cũ của đồng nghiệp thành link email: giữ email và tên để vẫn nhắc, gửi lại được."""
    Link = apps.get_model('applications', 'ApplicationReviewLink')
    for link in (
        Link.objects.filter(recipient__isnull=False)
        .filter(Q(email='') | Q(reviewer_name=''))
        .select_related('recipient')
    ):
        link.email = link.email or (link.recipient.email or '').lower()
        link.reviewer_name = link.reviewer_name or link.recipient.full_name or link.email
        link.save(update_fields=['email', 'reviewer_name'])


class Migration(migrations.Migration):
    dependencies = [
        ('applications', '0014_remove_application_employer_rating'),
    ]

    operations = [
        migrations.RunPython(copy_recipient_email, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name='applicationreviewlink',
            name='recipient',
        ),
    ]
