from pathlib import Path

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from apps.jobs.models import JobCategory, JobCategoryLocalization
from common.storage.media import public_media_storage

GROUP_ICON_DIR = Path(__file__).resolve().parents[2] / 'seed_data' / 'category_icons'
GROUP_ICON_STORAGE_DIR = 'jobs/categories/logos'
# Icon mặc định cho nhóm nghề (Fluent Emoji 3D, MIT). Chỉ gán khi nhóm chưa có
# logo, nên logo admin đã upload không bị ghi đè.
GROUP_ICONS = {
    'Kinh doanh/Bán hàng': 'chart_increasing',
    'Marketing/PR/Quảng cáo': 'megaphone',
    'Chăm sóc khách hàng': 'headphone',
    'Nhân sự/Hành chính/Pháp chế': 'clipboard',
    'Công nghệ thông tin': 'laptop',
    'Kế toán/Kiểm toán/Thuế': 'abacus',
    'Thiết kế/Sáng tạo': 'artist_palette',
    'Lao động phổ thông': 'hammer_and_wrench',
    'Tài chính/Ngân hàng/Bảo hiểm': 'bank',
    'Y tế/Dược': 'pill',
    'Giáo dục/Đào tạo': 'graduation_cap',
    'Nhà hàng/Khách sạn/Du lịch': 'fork_and_knife_with_plate',
    'Xây dựng/Kiến trúc': 'building_construction',
    'Kỹ thuật/Sản xuất': 'gear',
    'Logistics/Xuất nhập khẩu/Mua hàng': 'delivery_truck',
    'Ngoại ngữ/Biên phiên dịch': 'globe_with_meridians',
}

# 3-level taxonomy: nhóm nghề -> nghề -> vị trí chuyên môn
SEED_CATEGORIES = {
    'Kinh doanh/Bán hàng': {
        'Sales Xuất nhập khẩu/Logistics': ['Sales Logistics', 'Sales Xuất nhập khẩu khác'],
        'Sales Bất động sản': ['Môi giới bất động sản', 'Sales Bất động sản khác'],
        'Sales Xây dựng': [
            'Kinh doanh thiết bị/vật liệu xây dựng',
            'Kinh doanh nội thất',
            'Tư vấn thiết kế xây dựng',
        ],
        'Sales Giáo dục/Khoá học': ['Tư vấn tuyển sinh/khoá học', 'Tư vấn du học/định cư'],
        'Nhân viên kinh doanh': ['Telesales', 'Sales Admin', 'Sales Online'],
        'Sales B2B/Dự án': ['Sales B2B', 'Sales phần mềm/giải pháp IT', 'Business Development'],
        'Bán lẻ/Cửa hàng': ['Nhân viên bán hàng cửa hàng', 'Thu ngân', 'Quản lý cửa hàng'],
    },
    'Marketing/PR/Quảng cáo': {
        'Digital Marketing': ['SEO/SEM', 'Quảng cáo Facebook/Google'],
        'Content': ['Content Marketing', 'Copywriter'],
        'PR/Truyền thông': ['Quan hệ công chúng', 'Tổ chức sự kiện'],
    },
    'Chăm sóc khách hàng': {
        'CSKH/Vận hành': ['Nhân viên CSKH', 'Tổng đài viên', 'Trực page'],
    },
    'Nhân sự/Hành chính/Pháp chế': {
        'Nhân sự': ['Tuyển dụng', 'C&B', 'Đào tạo'],
        'Hành chính': ['Hành chính văn phòng', 'Lễ tân', 'Thư ký/Trợ lý'],
        'Pháp chế': ['Pháp chế doanh nghiệp', 'Luật sư'],
    },
    'Công nghệ thông tin': {
        'Lập trình Web': ['Frontend Developer', 'Backend Developer', 'Fullstack Developer'],
        'Lập trình Mobile': ['Android Developer', 'iOS Developer', 'React Native/Flutter'],
        'Data/AI': ['Data Analyst', 'Data Engineer', 'AI/Machine Learning Engineer'],
        'DevOps/System': ['DevOps Engineer', 'System Admin', 'Cloud Engineer'],
        'Kiểm thử/QA': ['Manual Tester', 'Automation Tester'],
        'IT Support': ['IT Helpdesk', 'IT phần cứng/mạng'],
        'Quản lý sản phẩm/dự án IT': [
            'Product Manager',
            'Project Manager',
            'Business Analyst',
            'BrSE',
        ],
        'An ninh mạng': ['Security Engineer', 'Pentester'],
        'Lập trình nhúng/IoT': ['Embedded Developer', 'IoT Engineer'],
    },
    'Kế toán/Kiểm toán/Thuế': {
        'Kế toán': ['Kế toán tổng hợp', 'Kế toán nội bộ', 'Kế toán công nợ'],
        'Kiểm toán/Thuế': ['Kiểm toán nội bộ', 'Chuyên viên thuế'],
    },
    'Thiết kế/Sáng tạo': {
        'Thiết kế': ['UI/UX Designer', 'Graphic Designer', 'Thiết kế nội thất'],
        'Media': ['Video Editor', 'Photographer'],
    },
    'Lao động phổ thông': {
        'Sản xuất/Kho vận': ['Công nhân sản xuất', 'Nhân viên kho', 'Đóng gói'],
        'Dịch vụ': ['Lái xe/Giao hàng', 'Bảo vệ', 'Tạp vụ'],
    },
    'Tài chính/Ngân hàng/Bảo hiểm': {
        'Ngân hàng': ['Giao dịch viên', 'Chuyên viên tín dụng', 'Chuyên viên quan hệ khách hàng'],
        'Tài chính/Đầu tư': ['Chuyên viên phân tích tài chính', 'Môi giới chứng khoán'],
        'Bảo hiểm': ['Tư vấn bảo hiểm', 'Chuyên viên bồi thường bảo hiểm'],
    },
    'Y tế/Dược': {
        'Y tế': ['Bác sĩ', 'Điều dưỡng', 'Kỹ thuật viên xét nghiệm'],
        'Dược': ['Dược sĩ', 'Trình dược viên', 'Nhân viên kho dược'],
    },
    'Giáo dục/Đào tạo': {
        'Giảng dạy': ['Giáo viên tiếng Anh', 'Giáo viên mầm non', 'Gia sư/Trợ giảng'],
        'Quản lý giáo dục': ['Giáo vụ/Quản lý lớp học', 'Chuyên viên phát triển chương trình'],
    },
    'Nhà hàng/Khách sạn/Du lịch': {
        'Nhà hàng/F&B': ['Đầu bếp', 'Phục vụ', 'Pha chế/Barista'],
        'Khách sạn': ['Lễ tân khách sạn', 'Nhân viên buồng phòng', 'Quản lý khách sạn'],
        'Du lịch': ['Hướng dẫn viên du lịch', 'Điều hành tour'],
    },
    'Xây dựng/Kiến trúc': {
        'Xây dựng': ['Kỹ sư xây dựng', 'Giám sát công trình', 'Kỹ sư dự toán (QS)'],
        'Kiến trúc': ['Kiến trúc sư', 'Họa viên kiến trúc'],
    },
    'Kỹ thuật/Sản xuất': {
        'Cơ khí/Điện': ['Kỹ sư cơ khí', 'Kỹ sư điện', 'Kỹ thuật viên bảo trì'],
        'Điện tử/Tự động hóa': ['Kỹ sư điện tử', 'Kỹ sư tự động hóa'],
        'Quản lý sản xuất/Chất lượng': ['Kỹ sư sản xuất', 'Nhân viên QA/QC', 'Quản đốc sản xuất'],
    },
    'Logistics/Xuất nhập khẩu/Mua hàng': {
        'Xuất nhập khẩu': ['Nhân viên chứng từ xuất nhập khẩu', 'Nhân viên khai báo hải quan'],
        'Logistics/Chuỗi cung ứng': [
            'Điều phối vận tải',
            'Nhân viên giao nhận (Forwarder)',
            'Chuyên viên chuỗi cung ứng',
        ],
        'Mua hàng': ['Nhân viên mua hàng', 'Chuyên viên mua hàng quốc tế'],
    },
    'Ngoại ngữ/Biên phiên dịch': {
        'Biên phiên dịch': [
            'Phiên dịch tiếng Nhật',
            'Phiên dịch tiếng Trung',
            'Phiên dịch tiếng Hàn',
            'Biên dịch tiếng Anh',
        ],
    },
}

# Baseline editorial data for the four CV preview languages. Production
# changes are managed in Django admin; get_or_create below never overwrites an
# administrator's reviewed wording.
POSITION_LOCALIZATIONS = {
    'AI/Machine Learning Engineer': {
        'en-US': 'AI/Machine Learning Engineer',
    },
    'Android Developer': {
        'en-US': 'Android Developer',
    },
    'Automation Tester': {
        'en-US': 'Automation Tester',
    },
    'Backend Developer': {
        'en-US': 'Backend Developer',
    },
    'Bảo vệ': {'en-US': 'Security Guard'},
    'C&B': {
        'en-US': 'Compensation & Benefits Specialist',
    },
    'Chuyên viên thuế': {
        'en-US': 'Tax Specialist',
    },
    'Cloud Engineer': {
        'en-US': 'Cloud Engineer',
    },
    'Công nhân sản xuất': {
        'en-US': 'Production Worker',
    },
    'Content Marketing': {
        'en-US': 'Content Marketing Specialist',
    },
    'Copywriter': {'en-US': 'Copywriter'},
    'Đào tạo': {'en-US': 'Training Specialist'},
    'Data Analyst': {'en-US': 'Data Analyst'},
    'Data Engineer': {'en-US': 'Data Engineer'},
    'DevOps Engineer': {
        'en-US': 'DevOps Engineer',
    },
    'Đóng gói': {'en-US': 'Packing Worker'},
    'Frontend Developer': {
        'en-US': 'Frontend Developer',
    },
    'Fullstack Developer': {
        'en-US': 'Fullstack Developer',
    },
    'Graphic Designer': {
        'en-US': 'Graphic Designer',
    },
    'Hành chính văn phòng': {
        'en-US': 'Office Administrator',
    },
    'iOS Developer': {'en-US': 'iOS Developer'},
    'IT Helpdesk': {
        'en-US': 'IT Helpdesk Specialist',
    },
    'IT phần cứng/mạng': {
        'en-US': 'IT Hardware/Network Specialist',
    },
    'Kế toán công nợ': {
        'en-US': 'Accounts Receivable/Payable Accountant',
    },
    'Kế toán nội bộ': {
        'en-US': 'Internal Accountant',
    },
    'Kế toán tổng hợp': {
        'en-US': 'General Accountant',
    },
    'Kiểm toán nội bộ': {
        'en-US': 'Internal Auditor',
    },
    'Kinh doanh nội thất': {
        'en-US': 'Interior Sales Specialist',
    },
    'Kinh doanh thiết bị/vật liệu xây dựng': {
        'en-US': 'Construction Equipment/Materials Sales',
    },
    'Lái xe/Giao hàng': {
        'en-US': 'Driver/Delivery Staff',
    },
    'Lễ tân': {'en-US': 'Receptionist'},
    'Luật sư': {'en-US': 'Lawyer'},
    'Manual Tester': {'en-US': 'Manual Tester'},
    'Môi giới bất động sản': {
        'en-US': 'Real Estate Broker',
    },
    'Nhân viên CSKH': {
        'en-US': 'Customer Service Representative',
    },
    'Nhân viên kho': {'en-US': 'Warehouse Staff'},
    'Pháp chế doanh nghiệp': {
        'en-US': 'Corporate Legal Specialist',
    },
    'Photographer': {'en-US': 'Photographer'},
    'Quan hệ công chúng': {
        'en-US': 'Public Relations Specialist',
    },
    'Quảng cáo Facebook/Google': {
        'en-US': 'Facebook/Google Ads Specialist',
    },
    'React Native/Flutter': {
        'en-US': 'React Native/Flutter Developer',
    },
    'Sales Admin': {'en-US': 'Sales Administrator'},
    'Sales Bất động sản khác': {
        'en-US': 'Other Real Estate Sales',
    },
    'Sales Logistics': {
        'en-US': 'Logistics Sales Specialist',
    },
    'Sales Online': {
        'en-US': 'Online Sales Specialist',
    },
    'Sales Xuất nhập khẩu khác': {
        'en-US': 'Other Import-Export Sales',
    },
    'SEO/SEM': {'en-US': 'SEO/SEM Specialist'},
    'System Admin': {
        'en-US': 'System Administrator',
    },
    'Tạp vụ': {'en-US': 'Cleaner'},
    'Telesales': {
        'en-US': 'Telesales Representative',
    },
    'Thiết kế nội thất': {
        'en-US': 'Interior Designer',
    },
    'Thư ký/Trợ lý': {
        'en-US': 'Secretary/Assistant',
    },
    'Tổ chức sự kiện': {
        'en-US': 'Event Coordinator',
    },
    'Tổng đài viên': {
        'en-US': 'Call Center Agent',
    },
    'Trực page': {
        'en-US': 'Social Media Page Operator',
    },
    'Tư vấn du học/định cư': {
        'en-US': 'Study Abroad/Immigration Consultant',
    },
    'Tư vấn thiết kế xây dựng': {
        'en-US': 'Construction Design Consultant',
    },
    'Tư vấn tuyển sinh/khoá học': {
        'en-US': 'Admissions/Course Consultant',
    },
    'Tuyển dụng': {'en-US': 'Recruitment Specialist'},
    'UI/UX Designer': {
        'en-US': 'UI/UX Designer',
    },
    'Video Editor': {'en-US': 'Video Editor'},
    'Sales B2B': {'en-US': 'B2B Sales Executive'},
    'Sales phần mềm/giải pháp IT': {'en-US': 'IT Solution Sales'},
    'Business Development': {'en-US': 'Business Development Executive'},
    'Nhân viên bán hàng cửa hàng': {'en-US': 'Retail Sales Associate'},
    'Thu ngân': {'en-US': 'Cashier'},
    'Quản lý cửa hàng': {'en-US': 'Store Manager'},
    'Product Manager': {'en-US': 'Product Manager'},
    'Project Manager': {'en-US': 'Project Manager'},
    'Business Analyst': {'en-US': 'Business Analyst'},
    'BrSE': {'en-US': 'Bridge Software Engineer (BrSE)'},
    'Security Engineer': {'en-US': 'Security Engineer'},
    'Pentester': {'en-US': 'Penetration Tester'},
    'Embedded Developer': {'en-US': 'Embedded Software Developer'},
    'IoT Engineer': {'en-US': 'IoT Engineer'},
    'Giao dịch viên': {'en-US': 'Bank Teller'},
    'Chuyên viên tín dụng': {'en-US': 'Credit Officer'},
    'Chuyên viên quan hệ khách hàng': {'en-US': 'Relationship Manager'},
    'Chuyên viên phân tích tài chính': {'en-US': 'Financial Analyst'},
    'Môi giới chứng khoán': {'en-US': 'Stockbroker'},
    'Tư vấn bảo hiểm': {'en-US': 'Insurance Advisor'},
    'Chuyên viên bồi thường bảo hiểm': {'en-US': 'Insurance Claims Specialist'},
    'Bác sĩ': {'en-US': 'Doctor'},
    'Điều dưỡng': {'en-US': 'Nurse'},
    'Kỹ thuật viên xét nghiệm': {'en-US': 'Medical Laboratory Technician'},
    'Dược sĩ': {'en-US': 'Pharmacist'},
    'Trình dược viên': {'en-US': 'Medical Representative'},
    'Nhân viên kho dược': {'en-US': 'Pharmacy Warehouse Staff'},
    'Giáo viên tiếng Anh': {'en-US': 'English Teacher'},
    'Giáo viên mầm non': {'en-US': 'Preschool Teacher'},
    'Gia sư/Trợ giảng': {'en-US': 'Tutor/Teaching Assistant'},
    'Giáo vụ/Quản lý lớp học': {'en-US': 'Academic Coordinator'},
    'Chuyên viên phát triển chương trình': {'en-US': 'Curriculum Developer'},
    'Đầu bếp': {'en-US': 'Chef/Cook'},
    'Phục vụ': {'en-US': 'Waiter/Waitress'},
    'Pha chế/Barista': {'en-US': 'Bartender/Barista'},
    'Lễ tân khách sạn': {'en-US': 'Hotel Receptionist'},
    'Nhân viên buồng phòng': {'en-US': 'Housekeeping Attendant'},
    'Quản lý khách sạn': {'en-US': 'Hotel Manager'},
    'Hướng dẫn viên du lịch': {'en-US': 'Tour Guide'},
    'Điều hành tour': {'en-US': 'Tour Operator'},
    'Kỹ sư xây dựng': {'en-US': 'Civil Engineer'},
    'Giám sát công trình': {'en-US': 'Construction Supervisor'},
    'Kỹ sư dự toán (QS)': {'en-US': 'Quantity Surveyor'},
    'Kiến trúc sư': {'en-US': 'Architect'},
    'Họa viên kiến trúc': {'en-US': 'Architectural Draftsperson'},
    'Kỹ sư cơ khí': {'en-US': 'Mechanical Engineer'},
    'Kỹ sư điện': {'en-US': 'Electrical Engineer'},
    'Kỹ thuật viên bảo trì': {'en-US': 'Maintenance Technician'},
    'Kỹ sư điện tử': {'en-US': 'Electronics Engineer'},
    'Kỹ sư tự động hóa': {'en-US': 'Automation Engineer'},
    'Kỹ sư sản xuất': {'en-US': 'Production Engineer'},
    'Nhân viên QA/QC': {'en-US': 'QA/QC Inspector'},
    'Quản đốc sản xuất': {'en-US': 'Production Supervisor'},
    'Nhân viên chứng từ xuất nhập khẩu': {'en-US': 'Import-Export Documentation Staff'},
    'Nhân viên khai báo hải quan': {'en-US': 'Customs Declaration Staff'},
    'Điều phối vận tải': {'en-US': 'Transport Coordinator'},
    'Nhân viên giao nhận (Forwarder)': {'en-US': 'Freight Forwarder'},
    'Chuyên viên chuỗi cung ứng': {'en-US': 'Supply Chain Specialist'},
    'Nhân viên mua hàng': {'en-US': 'Purchasing Staff'},
    'Chuyên viên mua hàng quốc tế': {'en-US': 'International Procurement Specialist'},
    'Phiên dịch tiếng Nhật': {'en-US': 'Japanese Interpreter'},
    'Phiên dịch tiếng Trung': {'en-US': 'Chinese Interpreter'},
    'Phiên dịch tiếng Hàn': {'en-US': 'Korean Interpreter'},
    'Biên dịch tiếng Anh': {'en-US': 'English Translator'},
}


def assign_default_group_icon(group):
    """Đưa icon mặc định vào kho media (key cố định, upload một lần) rồi gán logo_url."""
    stem = GROUP_ICONS.get(group.name)
    if group.logo_url or not stem:
        return False
    storage = public_media_storage()
    key = f'{GROUP_ICON_STORAGE_DIR}/default-{stem}.webp'
    if not storage.exists(key):
        icon = ContentFile((GROUP_ICON_DIR / f'{stem}.webp').read_bytes(), name=f'{stem}.webp')
        # Gắn rõ loại file: mimetypes của một số bản Python không biết đuôi .webp,
        # khi đó S3/R2 lưu thành application/octet-stream.
        icon.content_type = 'image/webp'
        key = storage.save(key, icon)
    group.logo_url = key
    group.save(update_fields=['logo_url'])
    return True


class Command(BaseCommand):
    help = 'Seed job_categories with a 3-level taxonomy (nhóm nghề -> nghề -> vị trí chuyên môn).'

    def handle(self, *args, **options):
        count = 0
        icons = 0
        seen = []
        for group_name, jobs in SEED_CATEGORIES.items():
            group, created = JobCategory.objects.update_or_create(
                name=group_name,
                defaults={
                    'parent': None,
                    'category_type': JobCategory.CategoryType.OCCUPATION_GROUP,
                    'status': JobCategory.Status.ACTIVE,
                },
            )
            count += created
            icons += assign_default_group_icon(group)
            seen.append(group_name)
            for job_name, positions in jobs.items():
                job, created = JobCategory.objects.update_or_create(
                    name=job_name,
                    defaults={
                        'parent': group,
                        'category_type': JobCategory.CategoryType.DOMAIN,
                        'status': JobCategory.Status.ACTIVE,
                    },
                )
                count += created
                seen.append(job_name)
                for pos_name in positions:
                    position, created = JobCategory.objects.update_or_create(
                        name=pos_name,
                        defaults={
                            'parent': job,
                            'category_type': JobCategory.CategoryType.SPECIALIZATION,
                            'status': JobCategory.Status.ACTIVE,
                        },
                    )
                    count += created
                    seen.append(pos_name)
                    JobCategoryLocalization.objects.get_or_create(
                        category=position,
                        locale=JobCategoryLocalization.Locale.VI,
                        defaults={'display_name': pos_name, 'is_active': True},
                    )
                    for locale, display_name in POSITION_LOCALIZATIONS[pos_name].items():
                        JobCategoryLocalization.objects.get_or_create(
                            category=position,
                            locale=locale,
                            defaults={'display_name': display_name, 'is_active': True},
                        )
        # Retire leftovers from older seeds so the public tree stays clean.
        retired = JobCategory.objects.exclude(name__in=seen).update(
            status=JobCategory.Status.INACTIVE
        )
        self.stdout.write(
            self.style.SUCCESS(
                f'Seeded: {count} created, {icons} icons assigned, {retired} retired.'
            )
        )
