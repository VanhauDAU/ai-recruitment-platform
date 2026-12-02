import { useQuery } from '@tanstack/react-query'
import { Activity, Eye, FileLock2, KeyRound, ScrollText, ShieldAlert, MonitorSmartphone } from 'lucide-react'
import { Navigate, useLocation, useParams } from 'react-router'
import { useAdminAccess } from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import { adminDashboardKeys, getAdminQueueSummary } from '@/entities/dashboard/admin-dashboard'
import { getSecurityAlertSummary, securityAlertKeys } from '@/entities/system/security-alert'
import { DataRequestQueue } from '@/features/admin/account/review-data-requests'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { AccessControl } from '@/widgets/admin/access-control'
import { InvitationPanel } from '@/widgets/admin/account-management'
import { PiiAccessLog } from '@/widgets/admin/pii-access'
import { SecurityAlerts } from '@/widgets/admin/security-alerts'
import { SecurityAuditLog } from '@/widgets/admin/security-audit'
import { SecurityCenterShell } from '@/widgets/admin/security-center'
import { SecurityOverview } from '@/widgets/admin/security-overview'
import { SecuritySessions } from '@/widgets/admin/security-sessions'

function AccessControlWithInvitations() {
  return <AccessControl invitations={<InvitationPanel />} />
}

// Slug giữ đúng path cũ (`/bao-mat/canh-bao`…) nên link đã gửi (Telegram, bookmark) vẫn mở đúng mục.
const SECTIONS = [
  { key: 'tong-quan', area: 'monitor', superuser: true, label: m.admin_nav_security_overview, description: m.admin_security_section_overview_desc, icon: Activity, Content: SecurityOverview },
  { key: 'canh-bao', area: 'monitor', superuser: true, label: m.admin_nav_security_alerts, description: m.admin_security_section_alerts_desc, icon: ShieldAlert, Content: SecurityAlerts },
  { key: 'phien', area: 'monitor', superuser: true, label: m.admin_nav_security_sessions, description: m.admin_security_section_sessions_desc, icon: MonitorSmartphone, Content: SecuritySessions },
  { key: 'nhat-ky', area: 'audit', label: m.admin_nav_security_audit, description: m.admin_security_section_audit_desc, icon: ScrollText, Content: SecurityAuditLog },
  { key: 'kiem-soat-truy-cap', area: 'access', superuser: true, label: m.admin_nav_access_control, description: m.admin_security_section_access_desc, icon: KeyRound, Content: AccessControlWithInvitations },
  { key: 'yeu-cau-du-lieu', area: 'data', label: m.admin_security_nav_requests, description: m.admin_security_section_requests_desc, icon: FileLock2, Content: DataRequestQueue },
  { key: 'truy-cap-du-lieu', area: 'data', label: m.admin_nav_pii_access, description: m.admin_security_section_pii_desc, icon: Eye, Content: PiiAccessLog },
]
const AREA_LABELS = {
  monitor: m.admin_security_area_monitor,
  audit: m.admin_security_area_audit,
  access: m.admin_security_area_access,
  data: m.admin_security_area_data,
}

/** Một trang cho mọi việc bảo mật và dữ liệu cá nhân; mục nằm trên URL `/bao-mat/<mục>`. */
export default function SecurityCenter() {
  const { pathname } = useLocation()
  // `/bao-mat/:section`, hoặc route tĩnh `/bao-mat/yeu-cau-du-lieu` (đích của link cũ).
  const section = useParams().section ?? pathname.split('/').filter(Boolean).at(-1)
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const allowed = SECTIONS.filter((item) => isSuperuser || !item.superuser)
  const alerts = useQuery({
    queryKey: securityAlertKeys.summary,
    queryFn: ({ signal }) => getSecurityAlertSummary({ signal }),
    enabled: isSuperuser,
  })
  const queues = useQuery({ queryKey: adminDashboardKeys.queues, queryFn: ({ signal }) => getAdminQueueSummary({ signal }) })
  const counts = {
    'canh-bao': alerts.data?.active,
    'yeu-cau-du-lieu': queues.data?.queues?.find((queue) => queue.key === 'privacy_requests')?.count,
  }

  const active = allowed.find((item) => item.key === section)
  if (!active) return <Navigate to={adminPath(`/bao-mat/${allowed[0].key}`)} replace />

  const { Content } = active
  return (
    <SecurityCenterShell
      activeKey={active.key}
      sections={allowed.map((item) => {
        const Icon = item.icon
        return {
          key: item.key,
          area: item.area,
          areaLabel: AREA_LABELS[item.area](),
          label: item.label(),
          description: item.description(),
          icon: <Icon aria-hidden />,
          href: adminPath(`/bao-mat/${item.key}`),
          count: counts[item.key] || 0,
        }
      })}
    >
      <Content key={active.key} />
    </SecurityCenterShell>
  )
}
