import json
from unittest.mock import patch

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from channels.testing import WebsocketCommunicator
from django.test import SimpleTestCase

from config.asgi import application

from ..domain import (
    ADMIN_GROUP,
    CLOSE_UNAUTHORIZED,
    EMPLOYER_INTERVIEW_CHANGED,
    company_group,
    user_group,
)
from ..services import SocketIdentity

IDENTITY = SocketIdentity(user_id=7, sid='sid-1', auth_revision=1)
ADMIN = SocketIdentity(user_id=9, sid='sid-2', auth_revision=1, is_admin=True)
EMPLOYER_A = SocketIdentity(user_id=10, sid='sid-3', auth_revision=1, company_id=42)
EMPLOYER_B = SocketIdentity(user_id=11, sid='sid-4', auth_revision=1, company_id=99)
SAME_ORIGIN = [(b'origin', b'http://testserver'), (b'host', b'testserver')]


def communicator(ticket='t', headers=SAME_ORIGIN):
    return WebsocketCommunicator(application, f'/ws/notifications/?ticket={ticket}', headers)


class NotificationConsumerTests(SimpleTestCase):
    @async_to_sync
    async def test_valid_ticket_joins_only_its_own_group_and_receives_pushes(self):
        with patch('apps.realtime.api.consumers.redeem_ticket', return_value=IDENTITY):
            socket = communicator()
            connected, _ = await socket.connect()
            self.assertTrue(connected)
            ready = await socket.receive_json_from()
            self.assertEqual(ready['type'], 'ready')
            self.assertIsInstance(ready['subscribed_at'], int)

            layer = get_channel_layer()
            await layer.group_send(user_group(8), {'type': 'push.event', 'event': {'type': 'x'}})
            event = {'type': 'notification.created', 'scope': 'employer'}
            await layer.group_send(user_group(7), {'type': 'push.event', 'event': event})

            self.assertEqual(await socket.receive_json_from(), event)
            self.assertTrue(await socket.receive_nothing())
            await socket.disconnect()

    @async_to_sync
    async def test_only_admin_sockets_receive_admin_queue_events(self):
        event = {'type': 'admin.queue.changed', 'queue': 'job_reports'}
        with patch('apps.realtime.api.consumers.redeem_ticket', side_effect=[IDENTITY, ADMIN]):
            member, admin = communicator(), communicator()
            for socket in (member, admin):
                await socket.connect()
                await socket.receive_json_from()

            await get_channel_layer().group_send(
                ADMIN_GROUP, {'type': 'push.event', 'event': event}
            )

            self.assertEqual(await admin.receive_json_from(), event)
            self.assertTrue(await member.receive_nothing())
            await member.disconnect()
            await admin.disconnect()

    @async_to_sync
    async def test_only_company_members_receive_company_interview_events(self):
        event = {
            'type': EMPLOYER_INTERVIEW_CHANGED,
            'application_public_id': 'app_1',
            'interview_public_id': 'itv_1',
        }
        with patch(
            'apps.realtime.api.consumers.redeem_ticket',
            side_effect=[EMPLOYER_A, EMPLOYER_B, IDENTITY],
        ):
            colleague, other_company, candidate = communicator(), communicator(), communicator()
            for socket in (colleague, other_company, candidate):
                await socket.connect()
                await socket.receive_json_from()

            await get_channel_layer().group_send(
                company_group(42), {'type': 'push.event', 'event': event}
            )

            self.assertEqual(await colleague.receive_json_from(), event)
            self.assertTrue(await other_company.receive_nothing())
            self.assertTrue(await candidate.receive_nothing())
            await colleague.disconnect()
            await other_company.disconnect()
            await candidate.disconnect()

    @async_to_sync
    async def test_ping_is_answered_and_other_messages_are_ignored(self):
        with patch('apps.realtime.api.consumers.redeem_ticket', return_value=IDENTITY):
            socket = communicator()
            await socket.connect()
            await socket.receive_json_from()
            await socket.send_to(text_data=json.dumps({'type': 'subscribe', 'user': 8}))
            await socket.send_to(text_data='x' * 1000)
            await socket.send_to(text_data=json.dumps({'type': 'ping'}))

            self.assertEqual(await socket.receive_json_from(), {'type': 'pong'})
            await socket.disconnect()

    @async_to_sync
    async def test_bad_ticket_is_closed_with_the_reauth_code(self):
        with patch('apps.realtime.api.consumers.redeem_ticket', return_value=None):
            socket = communicator()
            connected, _ = await socket.connect()
            self.assertTrue(connected)
            self.assertEqual(
                await socket.receive_output(),
                {'type': 'websocket.close', 'code': CLOSE_UNAUTHORIZED},
            )

    @async_to_sync
    async def test_cross_site_handshake_is_refused_before_the_ticket_is_read(self):
        with patch('apps.realtime.api.consumers.redeem_ticket') as redeem:
            socket = communicator(
                headers=[(b'origin', b'https://evil.example'), (b'host', b'testserver')]
            )
            connected, _ = await socket.connect()

        self.assertFalse(connected)
        redeem.assert_not_called()

    @async_to_sync
    async def test_socket_closes_when_the_session_is_revoked(self):
        with (
            patch('apps.realtime.api.consumers.redeem_ticket', return_value=IDENTITY),
            patch('apps.realtime.api.consumers.REVALIDATE_SECONDS', 0.01),
            patch('apps.realtime.api.consumers.identity_is_authorized', return_value=False),
        ):
            socket = communicator()
            await socket.connect()
            await socket.receive_json_from()

            self.assertEqual(
                await socket.receive_output(),
                {'type': 'websocket.close', 'code': CLOSE_UNAUTHORIZED},
            )
