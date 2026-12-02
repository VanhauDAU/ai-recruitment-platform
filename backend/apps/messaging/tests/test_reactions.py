"""Thả cảm xúc vào tin: một cảm xúc mỗi phía, đẩy realtime, không tính chưa đọc."""

import uuid

from django.urls import reverse
from rest_framework.test import APITestCase

from ..models import Conversation
from .factories import ConnectFixture


class ReactionTests(ConnectFixture, APITestCase):
    def setUp(self):
        super().setUp()
        self.login(self.candidate)
        self.conversation_id = self.client.post(
            reverse('candidate-conversation-list'), {'job': self.job.public_id}, format='json'
        ).data['public_id']
        self.message_id = self.client.post(
            reverse('candidate-conversation-messages', args=[self.conversation_id]),
            {'client_id': str(uuid.uuid4()), 'body': 'Chào anh chị'},
            format='json',
        ).data['public_id']

    def react(self, user, portal, emoji, message_id=None):
        self.login(user)
        return self.client.post(
            reverse(
                f'{portal}-conversation-message-reaction',
                args=[self.conversation_id, message_id or self.message_id],
            ),
            {'emoji': emoji},
            format='json',
        )

    def thread(self, user, portal):
        self.login(user)
        return self.client.get(
            reverse(f'{portal}-conversation-messages', args=[self.conversation_id])
        ).data['results']

    def test_each_side_sees_its_own_and_the_peer_reaction(self):
        unread_before = Conversation.objects.get(public_id=self.conversation_id).recruiter_unread

        mine = self.react(self.recruiter, 'employer', '👍')
        self.react(self.candidate, 'candidate', '❤️')

        self.assertEqual(mine.status_code, 200)
        self.assertEqual((mine.data['my_reaction'], mine.data['peer_reaction']), ('👍', ''))
        candidate_view = self.thread(self.candidate, 'candidate')[-1]
        self.assertEqual(
            (candidate_view['my_reaction'], candidate_view['peer_reaction']), ('❤️', '👍')
        )
        recruiter_view = self.thread(self.recruiter, 'employer')[-1]
        self.assertEqual(
            (recruiter_view['my_reaction'], recruiter_view['peer_reaction']), ('👍', '❤️')
        )
        conversation = Conversation.objects.get(public_id=self.conversation_id)
        self.assertEqual(conversation.recruiter_unread, unread_before)
        self.assertEqual(conversation.last_seq, 2)  # không sinh tin mới

    def test_changing_and_removing_pushes_an_update_to_both_sides(self):
        self.react(self.recruiter, 'employer', '👍')
        self.react(self.recruiter, 'employer', '😆')
        removed = self.react(self.recruiter, 'employer', '')

        self.assertEqual(removed.data['my_reaction'], '')
        updates = [
            event['message']['peer_reaction']
            for event in self.events(self.candidate)
            if event['type'] == 'chat.message.updated'
        ]
        self.assertEqual(updates, ['👍', '😆', ''])
        self.assertEqual(
            [e['type'] for e in self.events(self.recruiter)].count('chat.message.updated'), 3
        )

    def test_rejects_unknown_emoji_and_other_peoples_conversations(self):
        self.assertEqual(self.react(self.recruiter, 'employer', '🤡').status_code, 400)
        self.assertEqual(self.react(self.outsider, 'employer', '👍').status_code, 404)

    def test_system_message_cannot_be_reacted_to(self):
        system_id = self.thread(self.candidate, 'candidate')[0]['public_id']

        self.assertEqual(self.react(self.candidate, 'candidate', '👍', system_id).status_code, 404)

    def test_blocked_conversation_does_not_accept_reactions(self):
        self.login(self.recruiter)
        self.client.post(
            reverse('employer-conversation-block', args=[self.conversation_id]),
            {'blocked': True},
            format='json',
        )

        self.assertEqual(self.react(self.candidate, 'candidate', '👍').status_code, 403)
