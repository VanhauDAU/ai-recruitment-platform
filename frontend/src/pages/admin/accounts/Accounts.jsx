import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminAccountManagement } from '@/widgets/admin/account-management'

export default function Accounts() {
  return (
    <Page>
      <PageHeader title={m.admin_nav_candidates()} />
      <AdminAccountManagement />
    </Page>
  )
}
