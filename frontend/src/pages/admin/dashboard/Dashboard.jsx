import { useOutletContext } from 'react-router'
import { useSession } from '@/entities/account/session'
import { Page, PageHeader } from '@/shared/ui/layout'
import {
  AdminDashboardControls,
  AdminDashboardOverview,
  formatToday,
  greeting,
  useAdminDashboard,
} from '@/widgets/admin/dashboard'

export default function AdminDashboard() {
  const { adminAccess } = useOutletContext() || {}
  const { user } = useSession()
  const dashboard = useAdminDashboard()
  const tierLabel = adminAccess?.isSuperuser ? 'Superuser, toàn quyền hệ thống' : 'Quản trị viên nghiệp vụ'
  return (
    <Page>
      <PageHeader
        title={`${greeting()}, ${user?.full_name || user?.email || 'quản trị viên'}`}
        description={`${formatToday()} · ${tierLabel}`}
        actions={<AdminDashboardControls {...dashboard} />}
      />
      <AdminDashboardOverview query={dashboard.query} />
    </Page>
  )
}
