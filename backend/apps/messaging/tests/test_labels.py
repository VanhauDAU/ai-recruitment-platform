"""Nhãn hội thoại: riêng từng tài khoản, gắn/gỡ và lọc danh sách theo nhãn."""

import uuid

from django.urls import reverse
from rest_framework.test import APITestCase

from ..domain import MAX_LABELS_PER_USER
from ..models import ConversationLabel
from .factories import ConnectFixture


class ConversationLabelTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.login(self.candidate)
        self.conversation_id = self.client.post(
            reverse('candidate-conversation-list'), {'job': self.job.public_id}, format='json'
        ).data['public_id']
        self.client.post(
            reverse('candidate-conversation-messages', args=[self.conversation_id]),
            {'client_id': str(uuid.uuid4()), 'body': 'Chào anh chị'},
            format='json',
        )

    def create(self, name, color='blue', portal='employer'):
        return self.client.post(
            reverse(f'{portal}-conversation-label-list'),
            {'name': name, 'color': color},
            format='json',
        )

    def assign(self, label_ids, portal='employer', conversation_id=None):
        return self.client.put(
            reverse(
                f'{portal}-conversation-labels', args=[conversation_id or self.conversation_id]
            ),
            {'labels': label_ids},
            format='json',
        )

    def listed(self, portal='employer', **params):
        return self.client.get(reverse(f'{portal}-conversation-list'), params).data['results']

    def test_assign_and_filter_by_label(self):
        self.login(self.recruiter)
        hot = self.create('Tiềm năng', 'green').data
        later = self.create('Liên hệ sau').data

        response = self.assign([hot['public_id']])

        self.assertEqual(response.status_code, 200)
        self.assertEqual([item['name'] for item in response.data], ['Tiềm năng'])
        self.assertEqual(self.listed()[0]['labels'], [hot])
        self.assertEqual(len(self.listed(label=hot['public_id'])), 1)
        self.assertEqual(self.listed(label=later['public_id']), [])

        self.assign([])
        self.assertEqual(self.listed()[0]['labels'], [])

    def test_labels_are_private_to_their_owner(self):
        self.login(self.recruiter)
        hot = self.create('Tiềm năng').data
        self.assign([hot['public_id']])

        self.login(self.candidate)
        self.assertEqual(self.listed('candidate')[0]['labels'], [])
        self.assertEqual(self.client.get(reverse('candidate-conversation-label-list')).data, [])
        self.assertEqual(self.assign([hot['public_id']], 'candidate').status_code, 400)
        self.assertEqual(self.listed('candidate', label=hot['public_id']), [])
        mine = self.create('Công ty tốt', portal='candidate').data
        self.assign([mine['public_id']], 'candidate')

        self.login(self.recruiter)
        self.assertEqual(self.listed()[0]['labels'], [hot])
        detail = reverse('employer-conversation-label-detail', args=[mine['public_id']])
        self.assertEqual(self.client.delete(detail).status_code, 404)

    def test_rename_recolor_delete_and_duplicate_names(self):
        self.login(self.recruiter)
        label = self.create('Phỏng vấn').data
        self.assertEqual(self.create('phỏng VẤN').status_code, 400)
        self.assertEqual(self.create('Tên', 'neon').status_code, 400)

        detail = reverse('employer-conversation-label-detail', args=[label['public_id']])
        renamed = self.client.patch(detail, {'color': 'red'}, format='json')
        self.assertEqual((renamed.data['name'], renamed.data['color']), ('Phỏng vấn', 'red'))

        self.assign([label['public_id']])
        self.assertEqual(self.client.delete(detail).status_code, 204)
        self.assertEqual(self.listed()[0]['labels'], [])

    def test_label_limit(self):
        ConversationLabel.objects.bulk_create(
            ConversationLabel(owner=self.recruiter, name=f'N{index}', public_id=f'lbl_{index}')
            for index in range(MAX_LABELS_PER_USER)
        )
        self.login(self.recruiter)
        self.assertEqual(self.create('Thêm').status_code, 400)

    def test_cannot_label_someone_elses_conversation(self):
        self.login(self.outsider)
        label = self.create('Lạ').data
        self.assertEqual(self.assign([label['public_id']]).status_code, 404)
