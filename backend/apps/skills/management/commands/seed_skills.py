import json
from pathlib import Path

from django.core.management.base import BaseCommand

from apps.skills.models import Skill, SkillGroup
from apps.skills.services import apply_skill_merge

# Nhóm, tên gọi khác và các chỗ sửa cho phần danh mục ngoài SEED_SKILLS (kỹ năng nhập
# từ tin thật). Chạy lại an toàn; xem apply_skill_merge.
CATALOG = Path(__file__).resolve().parents[2] / 'seed_data' / 'skill_catalog.json'

# Alias chỉ là cách viết khác của cùng một kỹ năng. Công cụ cụ thể (PyTorch, Jenkins,
# Jest…) là kỹ năng riêng, không phải alias của khái niệm chung (Deep Learning, CI/CD,
# Unit Testing): tin cần công cụ này không khớp với CV chỉ có công cụ khác.
SEED_SKILLS = [
    ('ReactJS', 'Frontend', ['React', 'React.js']),
    ('Vue.js', 'Frontend', ['VueJS', 'Vue']),
    ('HTML/CSS', 'Frontend', ['HTML', 'CSS', 'HTML5', 'CSS3']),
    ('Tailwind CSS', 'Frontend', ['TailwindCSS']),
    ('TypeScript', 'Frontend', ['TS']),
    ('Django', 'Backend', ['Django REST Framework', 'DRF']),
    ('Node.js', 'Backend', ['NodeJS']),
    ('Express.js', 'Backend', []),
    ('FastAPI', 'Backend', []),
    ('REST API', 'Backend', ['RESTful API']),
    ('JWT Authentication', 'Backend', ['JWT', 'JSON Web Token']),
    ('PostgreSQL', 'Database', ['Postgres']),
    ('MySQL', 'Database', []),
    ('MongoDB', 'Database', ['Mongo']),
    ('SQL', 'Database', []),
    ('Docker', 'DevOps', ['Docker Compose']),
    ('CI/CD', 'DevOps', []),
    ('GitHub Actions', 'DevOps', []),
    ('Jenkins', 'DevOps', []),
    ('Linux', 'DevOps', []),
    ('Nginx', 'DevOps', []),
    ('Manual Testing', 'Testing', ['Test Case']),
    ('Postman', 'Testing', []),
    ('Unit Testing', 'Testing', []),
    ('Pytest', 'Testing', []),
    ('Jest', 'Testing', []),
    ('Selenium', 'Testing', []),
    ('Pandas', 'Data', []),
    ('Power BI', 'Data', ['PowerBI']),
    ('Data Analysis', 'Data', []),
    ('Excel', 'Data', ['Microsoft Excel']),
    ('Machine Learning', 'AI', ['ML']),
    ('scikit-learn', 'AI', ['sklearn']),
    ('NLP', 'AI', ['Natural Language Processing']),
    ('Deep Learning', 'AI', []),
    ('TensorFlow', 'AI', []),
    ('PyTorch', 'AI', []),
    ('Flutter', 'Mobile', []),
    ('React Native', 'Mobile', ['ReactNative']),
    ('Android (Kotlin)', 'Mobile', ['Kotlin']),
    ('iOS (Swift)', 'Mobile', ['Swift']),
]


class Command(BaseCommand):
    help = (
        'Seed the skills table with the standard skill catalog (single source of truth for skills).'
    )

    def handle(self, *args, **options):
        created, updated = 0, 0
        for name, group_name, aliases in SEED_SKILLS:
            group, _ = SkillGroup.objects.get_or_create(name=group_name)
            skill, was_created = Skill.objects.update_or_create(
                name=name, defaults={'group': group, 'is_active': True}
            )
            # Cộng thêm, không ghi đè: giữ tên gọi khác admin hay bảng gộp đã thêm.
            missing = [alias for alias in aliases if alias not in (skill.aliases or [])]
            if missing:
                skill.aliases = [*(skill.aliases or []), *missing]
                skill.save(update_fields=['aliases'])
            created += was_created
            updated += not was_created
        self.stdout.write(
            self.style.SUCCESS(f'Skills seeded: {created} created, {updated} updated.')
        )
        report = apply_skill_merge(json.loads(CATALOG.read_text(encoding='utf-8')))
        self.stdout.write(json.dumps(report, ensure_ascii=False))
