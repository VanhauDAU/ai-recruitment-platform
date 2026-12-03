from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('sitecontent', '0014_footer_status_page_link'),
    ]

    operations = [
        migrations.AlterField(
            model_name='banner',
            name='placement',
            field=models.CharField(choices=[('home_hero', 'Carousel trang chủ'), ('job_detail_sidebar', 'Thẻ ảnh sidebar trang chi tiết việc làm'), ('blog_sidebar', 'Banner sidebar bài viết cẩm nang'), ('blog_inline', 'Banner chèn giữa trang cẩm nang'), ('job_empty', 'Banner trang việc làm khi không có kết quả'), ('job_list_inline', 'Banner chèn giữa danh sách việc làm'), ('employer_dashboard', 'Banner Bảng tin nhà tuyển dụng')], default='home_hero', max_length=30),
        ),
    ]
