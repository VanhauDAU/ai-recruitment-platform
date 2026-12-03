import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvPositions, AdminCvTabs } from '@/widgets/admin/cv'

export default function AdminCvPositionsPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvPositions />
    </Page>
  )
}
