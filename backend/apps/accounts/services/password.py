"""Authenticated password setup/change for the account owner."""

from . import auth_sessions
from .admin_audit import record_admin_self_action
from .tokens import issue_tokens, revoke_refresh_tokens


def change_password(user, session, request, *, password, logout_all_sessions):
    """Set the new password, rotate the session and return a fresh token pair."""
    user.set_password(password)
    user.save(update_fields=['password', 'updated_at'])
    record_admin_self_action(
        user,
        'self_password_change',
        {'logout_all_sessions': logout_all_sessions},
    )

    if logout_all_sessions:
        revoke_refresh_tokens(user)
    else:
        auth_sessions.revoke_session(session)

    return issue_tokens(user, request, auth_method='password')
