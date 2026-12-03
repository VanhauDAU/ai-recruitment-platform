import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminJobManagement } from '@/widgets/admin/job-management'

export default function JobModeration() {
  return (
    <Page>
      <PageHeader title={m.admin_job_page_title()} />
      <AdminJobManagement />
    </Page>
  )
}
