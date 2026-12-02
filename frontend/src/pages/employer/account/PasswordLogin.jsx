import { useSearchParams } from 'react-router'
import { getReturnUrl } from '@/features/common/account/auth'
import { ChangePasswordForm } from '@/features/common/account/change-password'
import { SessionManager } from '@/features/common/account/session-management'
import { DataRequestsPanel } from '@/features/common/privacy/data-requests'
import { EmployerAccountSettingsShell } from '@/widgets/employer/account-settings'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_PHONE_VERIFY_URL } from '@/shared/config/portals'
import { Panel } from '@/shared/ui/layout'

// Sau khi đặt mật khẩu chỉ quay lại xác thực số điện thoại khi chính luồng đó gửi tới.
function phoneVerificationReturnUrl(value) {
  if (!value) return undefined
  try {
    return new URL(value, 'https://procv.local').pathname === EMPLOYER_PHONE_VERIFY_URL ? value : undefined
  } catch {
    return undefined
  }
}

export default function EmployerPasswordLogin() {
  const [searchParams] = useSearchParams()
  return (
    <EmployerAccountSettingsShell title={m.employer_account_page_password_title()} description={m.employer_account_page_password_desc()}>
      <Panel title={m.employer_account_settings_nav_password()}>
        <div className="max-w-3xl"><ChangePasswordForm successRedirect={phoneVerificationReturnUrl(getReturnUrl(searchParams))} /></div>
      </Panel>
      <Panel title={m.account_sessions_title()} description={m.account_sessions_subtitle()}>
        <SessionManager heading={false} />
      </Panel>
      <Panel title={m.privacy_requests_title()} description={m.privacy_requests_subtitle()}>
        <DataRequestsPanel heading={false} />
      </Panel>
    </EmployerAccountSettingsShell>
  )
}
