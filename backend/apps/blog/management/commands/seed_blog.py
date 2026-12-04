from django.core.management.base import BaseCommand

from apps.blog.models import PostCategory

# 6 danh mục ban đầu theo tài liệu mô tả (thứ tự trên thanh danh mục ngang).
CATEGORIES = [
    ('Định hướng nghề nghiệp', 'dinh-huong-nghe-nghiep'),
    ('Bí kíp tìm việc', 'bi-kip-tim-viec'),
    ('Chế độ lương thưởng', 'che-do-luong-thuong'),
    ('Kiến thức chuyên ngành', 'kien-thuc-chuyen-nganh'),
    ('Hành trang nghề nghiệp', 'hanh-trang-nghe-nghiep'),
    ('Thị trường và xu hướng tuyển dụng', 'thi-truong-xu-huong-tuyen-dung'),
]


class Command(BaseCommand):
    help = 'Seed danh mục blog (cấu hình blog nằm ở seed_sitecontent).'

    def handle(self, *args, **options):
        for order, (name, slug) in enumerate(CATEGORIES, start=1):
            cat, created = PostCategory.objects.get_or_create(
                slug=slug,
                defaults={'name': name, 'order': order},
            )
            if not created and (cat.name != name or cat.order != order):
                cat.name, cat.order = name, order
                cat.save(update_fields=['name', 'order'])
            self.stdout.write(f'{"+ " if created else "= "}category {slug}')

        self.stdout.write(self.style.SUCCESS('Seed blog xong.'))
