import { Divider } from 'antd'
import { useSearchParams } from 'react-router'
import { getReturnUrl } from '@/features/common/account/auth'
import { ChangePasswordForm } from '@/features/common/account/change-password'
import { SessionManager } from '@/features/common/account/session-management'
import { DataRequestsPanel } from '@/features/common/privacy/data-requests'
import { EMPLOYER_PHONE_VERIFY_URL } from '@/shared/config/portals'
import { EmployerAccountSettingsShell } from '@/widgets/employer/account-settings'
import { m } from '@/shared/config/i18n'

function isPhoneVerificationReturnUrl(value) {
  if (!value) return false
  try {
    const parsed = new URL(value, 'https://procv.local')
    return parsed.pathname === EMPLOYER_PHONE_VERIFY_URL
  } catch {
    return false
  }
}

export default function EmployerPasswordLogin() {
  const [searchParams] = useSearchParams()
  const requestedReturnUrl = getReturnUrl(searchParams)
  const successRedirect = isPhoneVerificationReturnUrl(requestedReturnUrl)
    ? requestedReturnUrl
    : undefined

  return (
    <EmployerAccountSettingsShell
      title={m.employer_account_page_password_title()}
      description={m.employer_account_page_password_desc()}
    >
      <ChangePasswordForm successRedirect={successRedirect} />
      <Divider className="!my-8" />
      <SessionManager />
      <Divider className="!my-8" />
      <DataRequestsPanel />
    </EmployerAccountSettingsShell>
  )
}
