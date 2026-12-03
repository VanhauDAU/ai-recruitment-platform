"""Write operations for the shared skills taxonomy."""

from django.db import IntegrityError, transaction

from ..domain import normalize_skill_name
from ..models import Skill, SkillGroup
from ..signals import skills_changed
from .admin import merge_skills


def create_skill(name, *, source):
    """Create a skill once, or return its existing canonical record."""
    cleaned_name = ' '.join(name.split())
    normalized_name = cleaned_name.lower()

    try:
        with transaction.atomic():
            return Skill.objects.get_or_create(
                normalized_name=normalized_name,
                defaults={'name': cleaned_name, 'source': source},
            )
    except IntegrityError:
        return Skill.objects.get(normalized_name=normalized_name), False


def _same_name(left, right):
    return normalize_skill_name(left) == normalize_skill_name(right)


def _find_skill(name):
    return Skill.objects.filter(normalized_name=normalize_skill_name(name)).first()


def _taken_elsewhere(variant, skill):
    """Cách viết đã là tên, hoặc tên gọi khác, của một kỹ năng khác `skill`."""
    key = normalize_skill_name(variant)
    others = Skill.objects.exclude(pk=skill.pk)
    if others.filter(normalized_name=key).exists():
        return True
    return any(
        key in map(normalize_skill_name, other.aliases or [])
        for other in others.filter(aliases__icontains=variant.strip())
    )


@transaction.atomic
def apply_skill_merge(merge):
    """Áp bảng gộp kỹ năng vào danh mục; chạy lại bao nhiêu lần cũng cho cùng kết quả.

    `merge` có các khóa (xem `ml/labeling/skill_merge.json`, `seed_data/skill_catalog.json`),
    áp theo thứ tự dưới đây:
    - `rename`: {tên cũ: tên mới}: sửa cách viết sai ("photoshop" → "Photoshop"); tên cũ
      khác chữ được giữ làm tên gọi khác. Tên mới đã là một kỹ năng khác thì gộp vào đó.
    - `merge`: {kỹ năng thừa: kỹ năng giữ lại}: gộp như thao tác gộp của admin (chuyển tin,
      CV, nhu cầu tìm việc; tên kỹ năng thừa thành tên gọi khác).
    - `split`: {tên kỹ năng: [alias]}: alias quá rộng được gỡ khỏi kỹ năng và thành
      một kỹ năng riêng cùng nhóm ("PyTorch" không còn là "Deep Learning": tin cần
      PyTorch không được coi là khớp với CV chỉ có TensorFlow).
    - `aliases`: {tên chuẩn: [cách viết khác]}: cách viết khác được nối vào `Skill.aliases`
      của kỹ năng chuẩn, để tin và CV ghi theo cách nào cũng về một kỹ năng.
    - `groups`: {tên nhóm: [tên kỹ năng]}: gán kỹ năng vào nhóm.

    Kỹ năng hoặc nhóm chưa có thì được tạo. Cách viết khác đã là tên hay tên gọi khác
    của một kỹ năng khác thì không tự gộp (bản ghi đó có thể đang được tin hoặc CV dùng)
    mà trả về trong `conflicts` để người chạy xử lý.
    """
    report = {
        'skills_created': 0,
        'skills_renamed': 0,
        'skills_merged': 0,
        'aliases_added': 0,
        'groups_created': 0,
        'skills_grouped': 0,
        'aliases_split': 0,
        'conflicts': [],
    }
    changed = set()

    def merge_into(source, target):
        merge_skills(actor=None, source=source, target=target)
        changed.discard(source.pk)
        report['skills_merged'] += 1

    for old, new in merge.get('rename', {}).items():
        skill = _find_skill(old)
        if skill is None or skill.name == new:
            continue
        other = _find_skill(new)
        if other is not None and other.pk != skill.pk:
            merge_into(skill, other)
            continue
        if not _same_name(skill.name, new) and not any(
            _same_name(skill.name, alias) for alias in skill.aliases or []
        ):
            skill.aliases = [*(skill.aliases or []), skill.name]
        skill.name = new
        skill.save(update_fields=['name', 'normalized_name', 'aliases'])
        changed.add(skill.pk)
        report['skills_renamed'] += 1
    for source_name, target_name in merge.get('merge', {}).items():
        source, target = _find_skill(source_name), _find_skill(target_name)
        if source is not None and target is not None and source.pk != target.pk:
            merge_into(source, target)
    for canonical, names in merge.get('split', {}).items():
        skill, created = create_skill(canonical, source=Skill.Source.IMPORT)
        report['skills_created'] += created
        kept = [
            alias
            for alias in skill.aliases or []
            if not any(_same_name(alias, name) for name in names)
        ]
        if kept != list(skill.aliases or []):
            report['aliases_split'] += len(skill.aliases) - len(kept)
            skill.aliases = kept
            skill.save(update_fields=['aliases'])
        for name in names:
            separate, created = create_skill(name, source=Skill.Source.IMPORT)
            report['skills_created'] += created
            if created and skill.group_id:
                separate.group = skill.group
                separate.save(update_fields=['group'])
    for canonical, variants in merge.get('aliases', {}).items():
        skill, created = create_skill(canonical, source=Skill.Source.IMPORT)
        report['skills_created'] += created
        aliases = list(skill.aliases or [])
        for variant in variants:
            if _same_name(variant, skill.name) or any(_same_name(variant, a) for a in aliases):
                continue
            if _taken_elsewhere(variant, skill):
                report['conflicts'].append(variant)
                continue
            aliases.append(variant)
            report['aliases_added'] += 1
        if aliases != list(skill.aliases or []):
            skill.aliases = aliases
            skill.save(update_fields=['aliases'])
    for group_name, names in merge.get('groups', {}).items():
        group, created = SkillGroup.objects.get_or_create(name=group_name)
        report['groups_created'] += created
        for name in names:
            skill, created = create_skill(name, source=Skill.Source.IMPORT)
            report['skills_created'] += created
            if skill.group_id != group.pk:
                skill.group = group
                skill.save(update_fields=['group'])
                changed.add(skill.pk)
                report['skills_grouped'] += 1
    if changed:
        skills_changed.send(sender=Skill, skill_ids=sorted(changed))
    return report
