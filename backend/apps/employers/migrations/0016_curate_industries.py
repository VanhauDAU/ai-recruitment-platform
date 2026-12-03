"""Dọn danh mục lĩnh vực công ty: gộp lĩnh vực trùng nghĩa, sửa chữ hoa, thêm lĩnh vực còn thiếu.

Các mục trùng do dữ liệu demo tạo theo tên khác với bộ tham chiếu ("Công nghệ thông tin"
cạnh "IT - Phần mềm"). Gộp thì chuyển công ty sang lĩnh vực giữ lại; công ty đã có lĩnh
vực đó thì bỏ dòng thừa, và nếu dòng thừa là lĩnh vực chính thì dòng giữ lại thành chính.
Chạy lại an toàn: mục không tồn tại thì bỏ qua.
"""

from django.db import migrations
from django.utils.text import slugify

RENAMES = {'Thiết kế / kiến trúc': 'Thiết kế / Kiến trúc'}

MERGES = {
    'Công nghệ thông tin': 'IT - Phần mềm',
    'Công nghệ - Viễn thông': 'Viễn thông',
    'Tài chính - Ngân hàng': 'Ngân hàng',
    'Sản xuất - Điện tử': 'Điện tử / Điện lạnh',
}

NEW_INDUSTRIES = [
    'An ninh / Bảo vệ',
    'Báo chí / Truyền hình',
    'Blockchain / Web3',
    'Dầu khí / Khoáng sản',
    'Dệt may / Da giày',
    'Dịch vụ thuê ngoài (BPO)',
    'Game',
    'Hàng không',
    'Hàng hải / Cảng biển',
    'Hóa chất',
    'Mỹ phẩm / Làm đẹp',
    'Nội thất / Đồ gỗ',
    'Ô tô / Xe máy',
    'Thể dục / Thể thao',
    'Thực phẩm / Đồ uống',
    'Trí tuệ nhân tạo (AI)',
    'Vật liệu xây dựng',
]


def _unique_slug(Industry, name):
    base = slugify(name.replace('Đ', 'D').replace('đ', 'd')) or 'linh-vuc'
    slug, suffix = base, 2
    while Industry.objects.filter(slug=slug).exists():
        slug, suffix = f'{base}-{suffix}', suffix + 1
    return slug


def curate(apps, schema_editor):
    Industry = apps.get_model('employers', 'Industry')
    CompanyIndustry = apps.get_model('employers', 'CompanyIndustry')

    for old, new in RENAMES.items():
        if not Industry.objects.filter(name=new).exists():
            Industry.objects.filter(name=old).update(name=new)

    for source_name, target_name in MERGES.items():
        source = Industry.objects.filter(name=source_name).first()
        target = Industry.objects.filter(name=target_name).first()
        if source is None or target is None:
            continue
        for row in CompanyIndustry.objects.filter(industry=source):
            existing = CompanyIndustry.objects.filter(company_id=row.company_id, industry=target)
            if existing.exists():
                row.delete()
                if row.is_primary:
                    existing.update(is_primary=True)
            else:
                row.industry = target
                row.save(update_fields=['industry'])
        source.delete()

    for name in NEW_INDUSTRIES:
        if not Industry.objects.filter(name=name).exists():
            Industry.objects.create(name=name, slug=_unique_slug(Industry, name), is_active=True)


class Migration(migrations.Migration):
    dependencies = [('employers', '0015_interview_calendar_notification_types')]

    operations = [migrations.RunPython(curate, migrations.RunPython.noop)]
