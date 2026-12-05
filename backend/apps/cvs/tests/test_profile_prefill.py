"""CV mới lấy sẵn ngày sinh, địa chỉ và ảnh đại diện từ hồ sơ ứng viên."""

import datetime
from io import BytesIO
from unittest import mock

from django.core.files.base import ContentFile
from django.db import connection
from django.urls import reverse
from PIL import Image

from apps.candidates.models import CandidateProfile
from apps.cvs.models import CvAsset, UserCv
from apps.cvs.services import assets as cv_assets
from common.storage.r2 import public_media_storage

from .api_case import CvApiTestCase


def png_bytes(color='#2255AA'):
    buffer = BytesIO()
    Image.new('RGB', (64, 64), color).save(buffer, format='PNG')
    return buffer.getvalue()


class CvProfilePrefillTests(CvApiTestCase):
    def create_blank_cv(self):
        response = self.client.post(
            reverse('cv-list-create'),
            {'title': 'CV', 'template_public_id': self.template.public_id, 'language': 'vi-VN'},
            format='json',
        )
        self.assertEqual(response.status_code, 201, response.data)
        return UserCv.objects.get(public_id=response.data['public_id'])

    def test_new_cv_takes_date_of_birth_and_address_from_the_profile(self):
        CandidateProfile.objects.update_or_create(
            user=self.candidate,
            defaults={'date_of_birth': datetime.date(1999, 5, 20), 'address': ' 12 Lê Lợi, Huế '},
        )

        personal = self.create_blank_cv().draft.content_json['personal_info']

        self.assertEqual(personal['date_of_birth'], '1999-05-20')
        self.assertEqual(personal['address'], '12 Lê Lợi, Huế')

    def test_new_cv_uses_the_account_avatar_and_reuses_the_copied_asset(self):
        path = public_media_storage().save(
            f'users/avatars/{self.candidate.public_id}/avatar.png', ContentFile(png_bytes())
        )
        self.candidate.avatar_url = path
        self.candidate.save(update_fields=['avatar_url'])

        first = self.create_blank_cv().draft.content_json['personal_info']['avatar_asset_id']
        second = self.create_blank_cv().draft.content_json['personal_info']['avatar_asset_id']

        asset = CvAsset.objects.get(public_id=first)
        self.assertEqual(asset.owner, self.candidate)
        self.assertEqual(asset.kind, CvAsset.Kind.AVATAR)
        self.assertEqual(second, first)

    def test_external_avatar_urls_are_not_fetched(self):
        self.candidate.avatar_url = 'https://lh3.googleusercontent.com/a/photo.jpg'
        self.candidate.save(update_fields=['avatar_url'])

        personal = self.create_blank_cv().draft.content_json['personal_info']

        self.assertFalse(personal.get('avatar_asset_id'))
        self.assertFalse(CvAsset.objects.filter(owner=self.candidate).exists())

    def test_avatar_is_copied_before_the_create_transaction_takes_row_locks(self):
        """I/O tới kho ảnh chậm không được giữ khóa user/mẫu CV trong transaction."""
        outer_depth = len(connection.atomic_blocks)
        depths = []
        original = cv_assets.create_avatar_asset_from_profile

        def spy(*, actor):
            depths.append(len(connection.atomic_blocks))
            return original(actor=actor)

        with mock.patch('apps.cvs.services.profile_prefill.create_avatar_asset_from_profile', spy):
            self.create_blank_cv()

        self.assertEqual(depths, [outer_depth])
