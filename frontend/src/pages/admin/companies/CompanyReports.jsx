import { CompanyReportQueue } from '@/features/admin/company/review-company-reports'
import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'

export default function CompanyReports() {
  return (
    <Page>
      <PageHeader title={m.admin_nav_queue_company_reports()} />
      <CompanyReportQueue />
    </Page>
  )
}
