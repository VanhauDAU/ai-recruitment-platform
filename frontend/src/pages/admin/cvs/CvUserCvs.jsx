import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs, AdminCvUserCvs } from '@/widgets/admin/cv'

export default function AdminCvUserCvsPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvUserCvs />
    </Page>
  )
}
