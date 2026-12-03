"""Thu hồi tin: chỉ người gửi, trong 60 giây, gỡ nội dung với cả hai phía."""

import uuid
from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.employers.tests.factories import PDF_BYTES
from common.storage.r2 import private_media_storage

from ..domain import RECALL_WINDOW_SECONDS
from ..models import Conversation, Message
from .test_attachments_interviews import ConversationMixin


class RecallTests(ConversationMixin, APITestCase):
    def send(self, user, portal, body='Chào anh chị'):
        self.login(user)
        return self.client.post(
            reverse(f'{portal}-conversation-messages', args=[self.conversation_id]),
            {'client_id': str(uuid.uuid4()), 'body': body},
            format='json',
        ).data['public_id']

    def recall(self, user, portal, message_id):
        self.login(user)
        return self.client.post(
            reverse(
                f'{portal}-conversation-message-recall', args=[self.conversation_id, message_id]
            )
        )

    def thread(self, user, portal):
        self.login(user)
        return self.client.get(
            reverse(f'{portal}-conversation-messages', args=[self.conversation_id])
        ).data['results']

    def test_sender_recalls_for_both_sides_and_the_list_preview_follows(self):
        message_id = self.send(self.candidate, 'candidate', 'Lỡ gửi nhầm')
        self.login(self.recruiter)
        self.client.post(
            reverse(
                'employer-conversation-message-reaction', args=[self.conversation_id, message_id]
            ),
            {'emoji': '👍'},
            format='json',
        )

        response = self.recall(self.candidate, 'candidate', message_id)

        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data['recalled'])
        self.assertEqual((response.data['body'], response.data['peer_reaction']), ('', ''))
        peer_view = self.thread(self.recruiter, 'employer')[-1]
        self.assertTrue(peer_view['recalled'])
        self.assertEqual(peer_view['body'], '')
        updates = [
            event['message']
            for event in self.events(self.recruiter)
            if event['type'] == 'chat.message.updated'
        ]
        self.assertTrue(updates[-1]['recalled'])
        conversation = Conversation.objects.get(public_id=self.conversation_id)
        self.assertEqual(
            (conversation.last_message_kind, conversation.last_message_preview), ('recalled', '')
        )
        self.assertEqual(Message.objects.get(public_id=message_id).body, '')

    def test_only_the_sender_can_recall(self):
        message_id = self.send(self.candidate, 'candidate')

        self.assertEqual(self.recall(self.recruiter, 'employer', message_id).status_code, 404)
        self.assertEqual(self.recall(self.outsider, 'employer', message_id).status_code, 404)
        self.assertFalse(Message.objects.get(public_id=message_id).recalled_at)

    def test_window_closes_after_sixty_seconds(self):
        message_id = self.send(self.recruiter, 'employer')
        Message.objects.filter(public_id=message_id).update(
            created_at=timezone.now() - timedelta(seconds=RECALL_WINDOW_SECONDS + 1)
        )

        response = self.recall(self.recruiter, 'employer', message_id)

        self.assertEqual(response.status_code, 403)
        self.assertIn('60', str(response.data['detail']))
        self.assertEqual(Message.objects.get(public_id=message_id).body, 'Chào anh chị')

    def test_recalling_twice_returns_the_recalled_message(self):
        message_id = self.send(self.candidate, 'candidate')
        self.recall(self.candidate, 'candidate', message_id)

        again = self.recall(self.candidate, 'candidate', message_id)

        self.assertEqual(again.status_code, 200)
        self.assertTrue(again.data['recalled'])

    def test_older_message_keeps_the_newer_preview(self):
        first = self.send(self.candidate, 'candidate', 'Tin đầu')
        self.send(self.candidate, 'candidate', 'Tin sau')

        self.recall(self.candidate, 'candidate', first)

        conversation = Conversation.objects.get(public_id=self.conversation_id)
        self.assertEqual(
            (conversation.last_message_kind, conversation.last_message_preview), ('text', 'Tin sau')
        )

    def test_system_message_cannot_be_recalled(self):
        system_id = self.thread(self.recruiter, 'employer')[0]['public_id']

        self.assertEqual(self.recall(self.recruiter, 'employer', system_id).status_code, 404)

    def test_recalled_file_is_deleted_and_no_longer_served(self):
        response = self.upload(self.candidate, 'candidate', 'cv.pdf', PDF_BYTES, 'application/pdf')
        message_id = response.data['public_id']
        key = Message.objects.get(public_id=message_id).attachment_key

        with self.captureOnCommitCallbacks(execute=True):
            recalled = self.recall(self.candidate, 'candidate', message_id)

        self.assertIsNone(recalled.data['file'])
        self.assertFalse(private_media_storage().exists(key))
        self.login(self.recruiter)
        stream = self.client.get(
            reverse('employer-conversation-message-file', args=[self.conversation_id, message_id])
        )
        self.assertEqual(stream.status_code, 404)

    def test_recalled_message_cannot_be_reacted_to(self):
        message_id = self.send(self.candidate, 'candidate')
        self.recall(self.candidate, 'candidate', message_id)
        self.login(self.recruiter)

        response = self.client.post(
            reverse(
                'employer-conversation-message-reaction', args=[self.conversation_id, message_id]
            ),
            {'emoji': '👍'},
            format='json',
        )

        self.assertEqual(response.status_code, 404)
