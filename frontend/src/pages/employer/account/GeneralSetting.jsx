import { EmployerNotificationPreferences } from '@/features/employer/account/configure-employer-notifications'
import { EmployerAccountSettingsShell } from '@/widgets/employer/account-settings'
import { m } from '@/shared/config/i18n'
import { Panel } from '@/shared/ui/layout'

export default function EmployerGeneralSettingsPage() {
  return (
    <EmployerAccountSettingsShell title={m.employer_account_settings_nav_general()} description={m.employer_account_page_general_desc()}>
      <Panel title={m.employer_account_settings_notify_heading()}><EmployerNotificationPreferences /></Panel>
    </EmployerAccountSettingsShell>
  )
}
