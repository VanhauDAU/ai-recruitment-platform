import { m } from '@/shared/config/i18n'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminAnnouncementManagement } from '@/widgets/admin/announcement-management'

export default function Announcements() {
  return (
    <Page>
      <PageHeader title={m.admin_nav_announcements()} />
      <AdminAnnouncementManagement />
    </Page>
  )
}
