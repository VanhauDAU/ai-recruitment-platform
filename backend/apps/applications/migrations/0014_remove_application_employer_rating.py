# Sao "Đánh giá nội bộ" đã chuyển thành phiếu Sàng lọc (0013).

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [('applications', '0013_move_evaluators_and_ratings')]

    operations = [migrations.RemoveField(model_name='application', name='employer_rating')]
