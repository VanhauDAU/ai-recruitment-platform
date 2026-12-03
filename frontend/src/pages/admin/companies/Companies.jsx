import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCompanyWorkspace } from '@/widgets/admin/company-directory'

export default function Companies() {
  return (
    <Page>
      <PageHeader title={m.admin_nav_companies()} />
      <AdminCompanyWorkspace />
    </Page>
  )
}
