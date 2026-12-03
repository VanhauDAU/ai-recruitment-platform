import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs } from '@/widgets/admin/cv-nav'
import { AdminCvTemplates } from '@/widgets/admin/cv-templates'

export default function AdminCvTemplatesPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvTemplates />
    </Page>
  )
}
