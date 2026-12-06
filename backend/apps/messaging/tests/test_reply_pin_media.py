"""Trả lời tin nhắn, ghim tin nhắn và danh sách ảnh/tệp/link trong hội thoại."""

import uuid

from django.urls import reverse
from rest_framework.test import APITestCase

from apps.employers.tests.factories import PDF_BYTES, PNG_BYTES
from apps.realtime.services import release_presence, touch_presence

from ..domain import MAX_PINNED_MESSAGES
from .test_attachments_interviews import ConversationMixin


class ReplyPinMediaTests(ConversationMixin, APITestCase):
    def send(self, user, portal, body='Chào anh chị', *, reply_to=''):
        self.login(user)
        payload = {'client_id': str(uuid.uuid4()), 'body': body}
        if reply_to:
            payload['reply_to'] = reply_to
        return self.client.post(
            reverse(f'{portal}-conversation-messages', args=[self.conversation_id]),
            payload,
            format='json',
        )

    def pin(self, user, portal, message_id, pinned=True):
        self.login(user)
        return self.client.post(
            reverse(f'{portal}-conversation-message-pin', args=[self.conversation_id, message_id]),
            {'pinned': pinned},
            format='json',
        )

    def detail(self, user, portal):
        self.login(user)
        return self.client.get(
            reverse(f'{portal}-conversation-detail', args=[self.conversation_id])
        )

    def media(self, user, portal, tab, **params):
        self.login(user)
        return self.client.get(
            reverse(f'{portal}-conversation-media', args=[self.conversation_id]),
            {'tab': tab, **params},
        )

    def test_reply_attaches_preview_and_hides_body_when_original_recalled(self):
        original = self.send(self.candidate, 'candidate', 'Em muốn hỏi lịch phỏng vấn').data
        reply = self.send(
            self.recruiter, 'employer', 'Thứ 5 lúc 10h nhé', reply_to=original['public_id']
        )

        self.assertEqual(reply.status_code, 201, reply.data)
        self.assertEqual(reply.data['reply_to']['public_id'], original['public_id'])
        self.assertEqual(reply.data['reply_to']['body'], 'Em muốn hỏi lịch phỏng vấn')
        self.assertFalse(reply.data['reply_to']['mine'])

        self.login(self.candidate)
        self.client.post(
            reverse(
                'candidate-conversation-message-recall',
                args=[self.conversation_id, original['public_id']],
            )
        )
        self.login(self.recruiter)
        rows = self.client.get(
            reverse('employer-conversation-messages', args=[self.conversation_id])
        ).data['results']
        replied_row = next(row for row in rows if row['public_id'] == reply.data['public_id'])
        self.assertTrue(replied_row['reply_to']['recalled'])
        self.assertEqual(replied_row['reply_to']['body'], '')

    def test_reply_rejects_unknown_or_system_message(self):
        self.login(self.recruiter)
        system_id = self.client.get(
            reverse('employer-conversation-messages', args=[self.conversation_id])
        ).data['results'][0]['public_id']

        bad_system = self.send(self.recruiter, 'employer', 'Trả lời hệ thống', reply_to=system_id)
        bad_missing = self.send(
            self.recruiter, 'employer', 'Trả lời không có', reply_to='msg_nonexistent'
        )

        self.assertEqual(bad_system.status_code, 400)
        self.assertEqual(bad_missing.status_code, 400)

    def test_pin_unpin_and_limit_and_recall_clears_pin(self):
        ids = [
            self.send(self.recruiter, 'employer', f'Tin ghim {index}').data['public_id']
            for index in range(MAX_PINNED_MESSAGES + 1)
        ]
        for message_id in ids[:MAX_PINNED_MESSAGES]:
            response = self.pin(self.recruiter, 'employer', message_id, True)
            self.assertEqual(response.status_code, 200, response.data)
            self.assertTrue(response.data['pinned'])

        overflow = self.pin(self.recruiter, 'employer', ids[-1], True)
        self.assertEqual(overflow.status_code, 400)

        detail_data = self.detail(self.candidate, 'candidate').data
        self.assertEqual(len(detail_data['pinned_messages']), MAX_PINNED_MESSAGES)
        self.assertEqual(
            detail_data['pinned_messages'][0]['public_id'], ids[MAX_PINNED_MESSAGES - 1]
        )

        unpinned = self.pin(self.candidate, 'candidate', ids[0], False)
        self.assertEqual(unpinned.status_code, 200)
        self.assertFalse(unpinned.data['pinned'])

        # Recalling a pinned message removes it from pinned_messages
        self.login(self.recruiter)
        self.client.post(
            reverse(
                'employer-conversation-message-recall',
                args=[self.conversation_id, ids[1]],
            )
        )
        remaining_ids = [
            item['public_id']
            for item in self.detail(self.recruiter, 'employer').data['pinned_messages']
        ]
        self.assertNotIn(ids[0], remaining_ids)
        self.assertNotIn(ids[1], remaining_ids)
        self.assertEqual(len(remaining_ids), MAX_PINNED_MESSAGES - 2)

    def test_media_tabs_return_images_files_and_links_separately(self):
        img = self.upload(self.candidate, 'candidate', 'photo.png', PNG_BYTES, 'image/png').data
        doc = self.upload(self.recruiter, 'employer', 'jd.pdf', PDF_BYTES, 'application/pdf').data
        link_msg = self.send(
            self.recruiter,
            'employer',
            'Xem https://procv.vn/jobs và www.example.com/guide.',
        ).data

        images = self.media(self.recruiter, 'employer', 'images').data
        files = self.media(self.recruiter, 'employer', 'files').data
        links = self.media(self.recruiter, 'employer', 'links').data

        self.assertEqual([item['public_id'] for item in images['results']], [img['public_id']])
        self.assertEqual([item['public_id'] for item in files['results']], [doc['public_id']])
        self.assertEqual(
            [item['href'] for item in links['results']],
            ['https://procv.vn/jobs', 'https://www.example.com/guide'],
        )
        self.assertTrue(
            all(item['public_id'] == link_msg['public_id'] for item in links['results'])
        )

    def test_presence_tracks_job_recruiter_multi_tab_and_file_etag_304(self):
        touch_presence(self.recruiter.pk, conn_id='tab-1', company_id=self.company.pk)
        touch_presence(self.recruiter.pk, conn_id='tab-2', company_id=self.company.pk)

        detail_online = self.detail(self.candidate, 'candidate').data
        self.assertTrue(detail_online['counterpart']['online'])
        self.assertIsNotNone(detail_online['counterpart']['last_active_at'])

        release_presence(self.recruiter.pk, conn_id='tab-1')
        self.login(self.candidate)
        pres_res = self.client.get(
            reverse('candidate-conversation-presence'), {'ids': self.conversation_id}
        )
        self.assertEqual(pres_res.status_code, 200)
        self.assertTrue(pres_res.data[self.conversation_id]['online'])

        release_presence(self.recruiter.pk, conn_id='tab-2')
        pres_after = self.client.get(
            reverse('candidate-conversation-presence'), {'ids': self.conversation_id}
        )
        self.assertFalse(pres_after.data[self.conversation_id]['online'])
        self.assertIsNotNone(pres_after.data[self.conversation_id]['last_active_at'])

        img = self.upload(self.candidate, 'candidate', 'photo.png', PNG_BYTES, 'image/png').data
        self.login(self.recruiter)
        file_url = reverse(
            'employer-conversation-message-file', args=[self.conversation_id, img['public_id']]
        )
        first_get = self.client.get(file_url)
        self.assertEqual(first_get.status_code, 200)
        etag = first_get['ETag']

        cached_get = self.client.get(file_url, HTTP_IF_NONE_MATCH=etag)
        self.assertEqual(cached_get.status_code, 304)
