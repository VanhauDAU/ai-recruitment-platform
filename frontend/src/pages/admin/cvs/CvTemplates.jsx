import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs, AdminCvTemplates } from '@/widgets/admin/cv'

export default function AdminCvTemplatesPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvTemplates />
    </Page>
  )
}
