from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('employers', '0024_employernotificationpreference_connect_message_email'),
    ]

    operations = [
        migrations.AddField(
            model_name='employernotificationpreference',
            name='new_application_emailed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
