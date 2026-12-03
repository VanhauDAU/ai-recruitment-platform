import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs } from '@/widgets/admin/cv-nav'
import { AdminCvUserCvs } from '@/widgets/admin/cv-user-cvs'

export default function AdminCvUserCvsPage() {
  return (
    <Page>
      <PageHeader title={m.admin_cv_title()} />
      <AdminCvTabs />
      <AdminCvUserCvs />
    </Page>
  )
}
