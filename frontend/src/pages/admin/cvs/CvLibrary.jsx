import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvLibrary, AdminCvTabs } from '@/widgets/admin/cv'

export default function AdminCvLibraryPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvLibrary />
    </Page>
  )
}
