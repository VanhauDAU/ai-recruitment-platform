from datetime import timedelta
from io import StringIO

from django.core.management import CommandError, call_command
from django.test import TestCase
from django.utils import timezone

from apps.accounts.models import AdminInvitation, User
from apps.accounts.services.admin_invitation_tokens import decode_admin_invitation_token
from apps.accounts.tests.factories import make_admin


class AdminInvitationLinkCommandTests(TestCase):
    def test_prints_a_link_valid_for_the_pending_invitation(self):
        root = make_admin('root@example.com', superuser=True)
        invited = User.objects.create_user('new@example.com', None, role=User.Role.ADMIN)
        invitation = AdminInvitation.objects.create(
            user=invited,
            invited_by=root,
            reason='test',
            expires_at=timezone.now() + timedelta(hours=72),
        )
        out = StringIO()

        call_command('admin_invitation_link', 'NEW@example.com', stdout=out)

        token = out.getvalue().strip().split('token=')[1]
        from urllib.parse import unquote

        decoded = decode_admin_invitation_token(unquote(token))
        self.assertEqual(decoded['invitation'], invitation.public_id)

    def test_fails_without_a_pending_invitation(self):
        with self.assertRaises(CommandError):
            call_command('admin_invitation_link', 'nobody@example.com')
