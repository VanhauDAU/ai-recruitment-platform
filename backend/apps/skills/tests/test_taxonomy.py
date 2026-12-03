import json
from io import StringIO
from tempfile import NamedTemporaryFile

from django.core.management import call_command
from django.test import TestCase

from apps.employers.tests.factories import make_company, make_employer, publish_job
from apps.jobs.models import JobSkill
from apps.matching.models import MatchDocument
from apps.skills.models import Skill, SkillGroup
from apps.skills.selectors import skills_by_names
from apps.skills.services import apply_skill_merge

MERGE = {
    'aliases': {'Excel': ['Excel nâng cao'], 'Golang': ['Go']},
    'groups': {'Phẩm chất cá nhân': ['Cẩn thận', 'Trung thực']},
}


class ApplySkillMergeTests(TestCase):
    def test_adds_aliases_groups_and_missing_skills(self):
        Skill.objects.create(name='Excel', aliases=['Microsoft Excel'])

        report = apply_skill_merge(MERGE)

        self.assertEqual(
            Skill.objects.get(name='Excel').aliases, ['Microsoft Excel', 'Excel nâng cao']
        )
        self.assertEqual(Skill.objects.get(name='Golang').aliases, ['Go'])
        group = SkillGroup.objects.get(name='Phẩm chất cá nhân')
        self.assertEqual(
            sorted(group.skills.values_list('name', flat=True)), ['Cẩn thận', 'Trung thực']
        )
        self.assertEqual(
            report,
            {
                'skills_created': 3,
                'skills_renamed': 0,
                'skills_merged': 0,
                'aliases_added': 2,
                'groups_created': 1,
                'skills_grouped': 2,
                'aliases_split': 0,
                'conflicts': [],
            },
        )
        # Tin ghi theo cách viết khác vẫn về đúng kỹ năng chuẩn.
        self.assertEqual(skills_by_names(['Excel nâng cao'])['excel nâng cao'].name, 'Excel')

    def test_running_twice_changes_nothing(self):
        apply_skill_merge(MERGE)

        report = apply_skill_merge(MERGE)

        self.assertEqual(Skill.objects.count(), 4)
        self.assertEqual(
            {key: report[key] for key in ('skills_created', 'aliases_added', 'skills_grouped')},
            {'skills_created': 0, 'aliases_added': 0, 'skills_grouped': 0},
        )

    def test_reports_a_variant_that_is_already_its_own_skill(self):
        Skill.objects.create(name='Go')

        report = apply_skill_merge(MERGE)

        self.assertEqual(report['conflicts'], ['Go'])
        self.assertEqual(Skill.objects.get(name='Golang').aliases, [])
        self.assertTrue(Skill.objects.filter(name='Go').exists())

    def test_split_turns_a_too_broad_alias_into_its_own_skill(self):
        group = SkillGroup.objects.create(name='AI')
        Skill.objects.create(name='Deep Learning', aliases=['DL', 'PyTorch'], group=group)

        report = apply_skill_merge({'split': {'Deep Learning': ['PyTorch', 'TensorFlow']}})

        self.assertEqual(Skill.objects.get(name='Deep Learning').aliases, ['DL'])
        self.assertEqual(
            list(
                Skill.objects.filter(name__in=['PyTorch', 'TensorFlow']).values_list(
                    'group__name', flat=True
                )
            ),
            ['AI', 'AI'],
        )
        self.assertEqual((report['aliases_split'], report['skills_created']), (1, 2))
        # Tin ghi "PyTorch" giờ về kỹ năng PyTorch, không về Deep Learning.
        self.assertEqual(skills_by_names(['PyTorch'])['pytorch'].name, 'PyTorch')
        self.assertEqual(
            apply_skill_merge({'split': {'Deep Learning': ['PyTorch']}})['aliases_split'], 0
        )

    def test_command_reads_the_table_from_a_file(self):
        out = StringIO()
        with NamedTemporaryFile('w', suffix='.json', encoding='utf-8') as source:
            json.dump(MERGE, source, ensure_ascii=False)
            source.flush()
            call_command('apply_skill_merge', source.name, stdout=out)

        self.assertEqual(json.loads(out.getvalue())['aliases_added'], 2)

    def test_rename_fixes_the_spelling_and_keeps_the_old_one_as_alias(self):
        skill = Skill.objects.create(name='logistic')
        Skill.objects.create(name='photoshop')

        report = apply_skill_merge({'rename': {'logistic': 'Logistics', 'photoshop': 'Photoshop'}})

        skill.refresh_from_db()
        self.assertEqual((skill.name, skill.aliases), ('Logistics', ['logistic']))
        # Chỉ khác chữ hoa thì không cần thêm tên gọi khác.
        self.assertEqual(Skill.objects.get(name='Photoshop').aliases, [])
        self.assertEqual(report['skills_renamed'], 2)
        self.assertEqual(
            apply_skill_merge({'rename': {'logistic': 'Logistics'}})['skills_renamed'], 0
        )

    def test_merge_moves_usages_and_rename_onto_an_existing_skill_merges(self):
        employer = make_employer('hr@example.com')
        job = publish_job(make_company(employer, name='Công ty A'), employer)
        source = Skill.objects.create(name='SaaS/CRM')
        Skill.objects.create(name='SaaS')
        JobSkill.objects.create(job=job, skill=source)
        Skill.objects.create(name='Vray')
        Skill.objects.create(name='V-Ray')

        report = apply_skill_merge({'rename': {'Vray': 'V-Ray'}, 'merge': {'SaaS/CRM': 'SaaS'}})

        self.assertEqual(report['skills_merged'], 2)
        self.assertEqual(JobSkill.objects.get(job=job).skill.name, 'SaaS')
        self.assertEqual(Skill.objects.get(name='SaaS').aliases, ['SaaS/CRM'])
        self.assertFalse(Skill.objects.filter(name__in=['SaaS/CRM', 'Vray']).exists())

    def test_alias_already_held_by_another_skill_is_a_conflict(self):
        Skill.objects.create(name='Kotlin Android', aliases=['Kotlin'])

        report = apply_skill_merge({'aliases': {'Android (Kotlin)': ['Kotlin']}})

        self.assertEqual(report['conflicts'], ['Kotlin'])
        self.assertEqual(Skill.objects.get(name='Android (Kotlin)').aliases, [])

    def test_renamed_and_regrouped_skills_update_stored_match_profiles(self):
        skill = Skill.objects.create(name='photoshop')
        other = Skill.objects.create(name='Excel')
        employer = make_employer('hr@example.com')
        document = MatchDocument.objects.create(
            kind=MatchDocument.Kind.JOB,
            job=publish_job(make_company(employer, name='Công ty A'), employer),
            content_hash='x',
            extractor_version='v',
            model_version='m',
            profile_json={
                'skills': [
                    {'skill_id': skill.pk, 'name': 'photoshop', 'group': '', 'counted': True},
                    {'skill_id': other.pk, 'name': 'Excel', 'group': '', 'counted': True},
                ]
            },
        )

        apply_skill_merge(
            {'rename': {'photoshop': 'Photoshop'}, 'groups': {'Thiết kế & đồ họa': ['Photoshop']}}
        )

        document.refresh_from_db()
        self.assertEqual(
            document.profile_json['skills'],
            [
                {
                    'skill_id': skill.pk,
                    'name': 'Photoshop',
                    'group': 'Thiết kế & đồ họa',
                    'counted': True,
                },
                {'skill_id': other.pk, 'name': 'Excel', 'group': '', 'counted': True},
            ],
        )

    def test_seed_applies_the_catalog_and_keeps_aliases_added_later(self):
        excel = Skill.objects.create(name='Excel', aliases=['Excel nâng cao'])

        call_command('seed_skills', stdout=StringIO())

        excel.refresh_from_db()
        self.assertEqual(excel.aliases, ['Excel nâng cao', 'Microsoft Excel'])
        self.assertEqual(Skill.objects.get(name='Photoshop').group.name, 'Thiết kế & đồ họa')
        self.assertIn('Adobe Photoshop', Skill.objects.get(name='Photoshop').aliases)
