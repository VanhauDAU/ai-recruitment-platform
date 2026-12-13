"""Account-owner profile, preferences and avatar edits."""

from common.storage.media import delete_local_media_url, save_image_upload

from .admin_audit import record_admin_self_action

AVATAR_MAX_DIMENSIONS = (1024, 1024)


def update_own_profile(user, changes):
    if not changes:
        return user
    for field, value in changes.items():
        setattr(user, field, value)
    user.save(update_fields=[*changes, 'updated_at'])
    record_admin_self_action(user, 'self_profile_update', {'fields': sorted(changes)})
    return user


def replace_avatar(user, upload):
    old_url = user.avatar_url
    saved = save_image_upload(
        upload,
        f'users/avatars/{user.public_id}',
        max_dimensions=AVATAR_MAX_DIMENSIONS,
    )
    user.avatar_url = saved['path']
    user.save(update_fields=['avatar_url', 'updated_at'])
    delete_local_media_url(old_url)
    return user


def remove_avatar(user):
    old_url = user.avatar_url
    if old_url:
        user.avatar_url = ''
        user.save(update_fields=['avatar_url', 'updated_at'])
        delete_local_media_url(old_url)
    return user
