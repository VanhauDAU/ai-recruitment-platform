"""Xóa tài khoản chờ của lời mời quản trị đã thu hồi mà người được mời chưa từng kích hoạt.

Từ nay thu hồi lời mời xóa luôn tài khoản chờ (ADR-0037); migration dọn các dòng còn sót từ
trước. Chỉ xóa tài khoản admin trạng thái ``pending``, chưa đăng nhập, không có lời mời nào
đang chờ hoặc đã nhận. Lịch sử vẫn nằm trong nhật ký kiểm toán.
"""

from django.db import migrations


def remove_revoked_invitees(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    AdminInvitation = apps.get_model('accounts', 'AdminInvitation')
    candidates = User.objects.filter(role='admin', status='pending', last_login__isnull=True)
    for user in candidates.iterator():
        invitations = AdminInvitation.objects.filter(user=user)
        if not invitations.exists() or invitations.exclude(status='revoked').exists():
            continue
        if user.password and not user.password.startswith('!'):
            continue
        invitations.delete()
        user.delete()


class Migration(migrations.Migration):
    dependencies = [('accounts', '0010_authsession_country_new_device')]

    operations = [migrations.RunPython(remove_revoked_invitees, migrations.RunPython.noop)]
