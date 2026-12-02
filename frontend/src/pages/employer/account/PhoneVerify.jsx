import { EmployerPhoneVerification } from '@/features/employer/account/verify-employer-account'
import { EmployerAccountSettingsShell } from '@/widgets/employer/account-settings'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_ACCOUNT_SETTINGS_URL } from '@/shared/config/portals'
import { useSmartBack } from '@/shared/hooks/use-smart-back'
import { Panel } from '@/shared/ui/layout'

export default function EmployerPhoneVerify() {
  const goBack = useSmartBack(EMPLOYER_ACCOUNT_SETTINGS_URL)
  return (
    <EmployerAccountSettingsShell title={m.employer_workspace_verification_step_phone()} description={m.employer_account_page_phone_desc()} onBack={goBack}>
      <Panel><EmployerPhoneVerification /></Panel>
    </EmployerAccountSettingsShell>
  )
}
