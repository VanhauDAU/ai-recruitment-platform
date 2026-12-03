import { AdminMfaPanel } from '@/features/admin/account/manage-admin-mfa'
import { ChangePasswordForm } from '@/features/common/account/change-password'
import { SessionManager } from '@/features/common/account/session-management'
import { m } from '@/shared/config/i18n'
import { Panel } from '@/shared/ui/layout'

export default function AdminSecurityPanel() {
  return (
    <div className="grid gap-4">
      <AdminMfaPanel />
      <Panel title="Đổi mật khẩu">
        <ChangePasswordForm defaultLogoutAllSessions />
      </Panel>
      <Panel title={m.account_sessions_title()} description={m.account_sessions_subtitle()}>
        <SessionManager heading={false} />
      </Panel>
    </div>
  )
}
