import { useSearchParams } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminAccountManagement } from '@/widgets/admin/account-management'

// Tiêu đề theo tab đang mở, trùng nhãn menu link tới tab đó.
const TAB_TITLES = {
  verification: m.admin_nav_queue_recruiter_verification,
  'domain-verification': m.admin_nav_queue_domain_verification,
}

export default function Recruiters() {
  const [searchParams] = useSearchParams()
  const title = TAB_TITLES[searchParams.get('tab')] ?? m.admin_nav_recruiters
  return (
    <Page>
      <PageHeader title={title()} />
      <AdminAccountManagement scope="recruiters" />
    </Page>
  )
}
