# Người chỉ chấm nhận link cá nhân (applications 0013 đã chuyển dữ liệu, ADR-0043).

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ('messaging', '0009_interview_end_and_reviews'),
        ('applications', '0013_move_evaluators_and_ratings'),
    ]

    operations = [migrations.RemoveField(model_name='interviewappointment', name='evaluators')]
