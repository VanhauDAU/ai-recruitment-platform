import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs } from '@/widgets/admin/cv-nav'
import { AdminCvPositions } from '@/widgets/admin/cv-positions'

export default function AdminCvPositionsPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvPositions />
    </Page>
  )
}
