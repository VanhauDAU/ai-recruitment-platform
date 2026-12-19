import random
from datetime import date

from django.test import SimpleTestCase, override_settings

from common.email.backend import is_undeliverable_address

from ..domain.companies import (
    BLOCKED_BRANDS,
    SECTORS,
    brand_name,
    company_profile,
    short_brand,
)
from ..domain.conversations import RECRUITER_OPENERS, addressing, render
from ..domain.people import gender_of_given, make_person
from ..domain.schedule import CANDIDATE_HOURS, TICK_MINUTES, draw_count, tick_share


class PeopleTests(SimpleTestCase):
    def test_person_is_plausible_and_consistent(self):
        rnd = random.Random(1)
        for _ in range(200):
            person = make_person(rnd, age_range=(22, 30), today=date(2026, 12, 19))
            parts = person.full_name.split()
            self.assertGreaterEqual(len(parts), 3)
            self.assertEqual(parts[0], person.surname)
            self.assertEqual(parts[-1], person.given_name)
            self.assertTrue(1996 <= person.birth_date.year <= 2004)
            self.assertRegex(person.phone, r'^0\d{9}$')
            self.assertRegex(person.email_handle, r'^[a-z0-9.]+$')

    def test_gender_follows_unambiguous_given_name(self):
        self.assertEqual(gender_of_given('Kiên', 'female'), 'male')
        self.assertEqual(gender_of_given('Hằng', 'male'), 'female')
        self.assertEqual(gender_of_given('Anh', 'female'), 'female')


class CompanyTests(SimpleTestCase):
    def test_brands_are_new_and_never_known_trademarks(self):
        rnd = random.Random(2)
        taken = set()
        for _ in range(150):
            brand = brand_name(rnd, taken)
            self.assertNotIn(brand.lower(), taken)
            self.assertNotIn(brand.lower(), BLOCKED_BRANDS)
            taken.add(brand.lower())

    def test_profile_mentions_brand_and_fits_model_limits(self):
        rnd = random.Random(3)
        for sector in SECTORS:
            profile = company_profile(rnd, sector, 'Talora', city='Hà Nội', this_year=2026)
            self.assertIn('Talora', profile['company_name'])
            self.assertIn('Talora', profile['description'])
            self.assertLessEqual(len(profile['headline']), 160)
            self.assertIn('Hà Nội', profile['address'])

    def test_short_brand_of_legacy_legal_names(self):
        self.assertEqual(short_brand('Công ty Cổ phần Logistics Kirra'), 'Kirra')
        self.assertEqual(short_brand('Công ty TNHH Sản xuất Ovalon Việt Nam'), 'Ovalon')
        self.assertEqual(short_brand('Mekora Software JSC'), 'Mekora')
        self.assertEqual(short_brand('Bất kỳ', 'Brand'), 'Brand')


class ConversationTests(SimpleTestCase):
    def test_every_opener_renders_with_addressing(self):
        voice = addressing(
            recruiter_gender='female', recruiter_age=35, candidate_age=24, rnd=random.Random(1)
        )
        values = {
            **voice,
            'c': 'Minh',
            'rn': 'Hà',
            'rtitle': 'HR Manager',
            'job': 'Kế toán',
            'brand': 'Kirra',
            'day': 'thứ 3',
            'salary': '15 triệu',
            'notice': '2 tuần',
            'city': 'Hà Nội',
        }
        for template in RECRUITER_OPENERS:
            text = render(template, **values)
            self.assertNotIn('{', text)
            self.assertTrue(text[0].isupper())


class ScheduleTests(SimpleTestCase):
    def test_ticks_spread_the_whole_daily_target(self):
        ticks = 60 // TICK_MINUTES
        total = sum(tick_share(hour, CANDIDATE_HOURS) * ticks for hour in range(24))
        self.assertAlmostEqual(total, 1.0)
        self.assertEqual(tick_share(3, CANDIDATE_HOURS), 0)

    def test_draw_count_matches_expectation(self):
        rnd = random.Random(4)
        draws = [draw_count(rnd, 0.3) for _ in range(5000)]
        self.assertAlmostEqual(sum(draws) / len(draws), 0.3, delta=0.03)
        self.assertEqual(draw_count(rnd, 0), 0)


class EmailSuppressionTests(SimpleTestCase):
    @override_settings(EMAIL_SUPPRESSED_DOMAINS=('hopthu.procv.site',))
    def test_showcase_mailbox_is_never_routed(self):
        self.assertTrue(is_undeliverable_address('minh.nguyen@hopthu.procv.site'))
        self.assertFalse(is_undeliverable_address('someone@gmail.com'))


class BlogBankTests(SimpleTestCase):
    def test_posts_are_complete_unique_and_new(self):
        from apps.blog.seed_data.catalog import POSTS as SEEDED
        from apps.blog.services.content import blog_html_plain_text

        from ..domain.blog_posts.catalog import POSTS, TAG_NAMES

        categories = {
            'dinh-huong-nghe-nghiep',
            'bi-kip-tim-viec',
            'che-do-luong-thuong',
            'kien-thuc-chuyen-nganh',
            'hanh-trang-nghe-nghiep',
            'thi-truong-xu-huong-tuyen-dung',
        }
        slugs = [post['slug'] for post in POSTS]
        self.assertGreaterEqual(len(POSTS), 24)
        self.assertEqual(len(slugs), len(set(slugs)))
        self.assertFalse(set(slugs) & {post['slug'] for post in SEEDED})
        for post in POSTS:
            with self.subTest(post['slug']):
                self.assertIn(post['category'], categories)
                self.assertLessEqual(set(post['tags']), set(TAG_NAMES))
                self.assertTrue(post['images'])
                self.assertLessEqual(len(post['seo_description']), 200)
                self.assertGreater(len(blog_html_plain_text(post['content']).split()), 400)
        self.assertTrue(
            all(a['category'] != b['category'] for a, b in zip(POSTS, POSTS[1:], strict=False))
        )


class StockManifestTests(SimpleTestCase):
    def test_every_group_used_by_content_has_photos(self):
        from ..domain.blog_posts.catalog import POSTS
        from ..domain.companies import SECTORS
        from ..services.media import stock_manifest

        manifest = stock_manifest()
        wanted = {group for post in POSTS for group in post['images']}
        wanted |= {f'office-{sector.key}' for sector in SECTORS} | {'office', 'team'}
        self.assertEqual({group for group in wanted if len(manifest.get(group, [])) < 2}, set())
