import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  IconBooks,
  IconBriefcase,
  IconBuildingSkyscraper,
  IconInbox,
  IconLayoutDashboard,
  IconMail,
  IconSettings,
  IconShieldLock,
  IconUsers,
} from '@tabler/icons-react'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useAdminAccess } from '@/entities/account/admin-access'
import { adminAccountKeys, getAdminAccountSummary } from '@/entities/account/admin-account'
import { useSession } from '@/entities/account/session'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { adminDashboardKeys, getAdminQueueSummary } from '@/entities/dashboard/admin-dashboard'
import { AdminReauthGate } from '@/features/admin/account/verify-admin-mfa'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { LoadingState } from '@/shared/ui/core'
import { AppShell, NavMenu } from '@/shared/ui/layout'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import {
  AdminAccountMenu,
  AdminBrand,
  AdminCommandPalette,
  AdminCreateMenu,
  AdminQueueBell,
  AdminSearchButton,
  useAdminCommandPalette,
  useAdminQueueRealtime,
} from '@/widgets/admin/shell'
import { ADMIN_NAVIGATION } from '../router/admin/admin-navigation.config'
import {
  attachBadgeCounts,
  buildAdminNavigation,
  findActiveAdminNavigation,
  flattenAdminNavigation,
  hasBadgeKey,
  hideEmptyGroups,
  queueBadgeCounts,
} from '../router/admin/admin-navigation'
import { ADMIN_ROUTES } from '../router/admin/admin-routes.config'
import '@/shared/ui/theme/workspace-utilities.css'

const ICONS = {
  accounts: <IconUsers />,
  companies: <IconBuildingSkyscraper />,
  content: <IconBooks />,
  dashboard: <IconLayoutDashboard />,
  email: <IconMail />,
  jobs: <IconBriefcase />,
  queues: <IconInbox />,
  security: <IconShieldLock />,
  settings: <IconSettings />,
}
const USERS_SUMMARY_PARAMS = { scope: 'users' }

/** Một mục của cây menu quản trị (đã gắn số hàng chờ) → mục NavMenu; số chỉ đỏ khi có việc quá hạn. */
function toNavItem(node) {
  return {
    key: node.key,
    label: node.label,
    icon: node.iconKey ? ICONS[node.iconKey] ?? <IconLayoutDashboard /> : undefined,
    to: node.href,
    count: node.badgeCount,
    countMuted: !node.badgeOverdue,
    countLabel: (node.badgeOverdue ? m.admin_nav_pending_count_overdue : m.admin_nav_pending_count)({
      count: formatNumber(node.badgeCount),
    }),
    ...(node.children ? { children: node.children.map(toNavItem) } : {}),
  }
}

/** Mục cấp một của menu; một gạch ngang ngăn giữa các khối `section` (tổng quan · dữ liệu · hệ thống). */
function toNavItems(nodes) {
  return nodes.flatMap((node, index) => {
    const previous = nodes[index - 1]
    const divider = previous && previous.section !== node.section ? [{ type: 'divider', key: `divider-${node.key}` }] : []
    return [...divider, toNavItem(node)]
  })
}

/** Badge hàng chờ: socket báo đổi thì làm mới ngay, polling chỉ là dự phòng khi socket đóng. */
function useQueueBadges(navigation, enabled) {
  useAdminQueueRealtime(enabled)
  const live = useRealtimeOpen()
  const poll = { refetchInterval: live ? false : 30_000, refetchOnWindowFocus: 'always', staleTime: 10_000 }
  const usersSummary = useQuery({
    queryKey: adminAccountKeys.summary(USERS_SUMMARY_PARAMS),
    queryFn: ({ signal }) => getAdminAccountSummary(USERS_SUMMARY_PARAMS, { signal }),
    enabled: enabled && hasBadgeKey(navigation, ['admin_invitations']),
    ...poll,
  })
  const queueSummary = useQuery({
    queryKey: adminDashboardKeys.queues,
    queryFn: ({ signal }) => getAdminQueueSummary({ signal }),
    enabled,
    ...poll,
  })
  // Duyệt/từ chối xong thì badge cập nhật ngay, không chờ lượt làm mới kế tiếp.
  const queryClient = useQueryClient()
  const mutating = useIsMutating()
  const wasMutating = useRef(false)
  useEffect(() => {
    if (wasMutating.current && !mutating) queryClient.invalidateQueries({ queryKey: adminDashboardKeys.queues })
    wasMutating.current = mutating > 0
  }, [mutating, queryClient])

  const withCounts = useMemo(() => attachBadgeCounts(navigation, {
    ...queueBadgeCounts(queueSummary.data),
    admin_invitations: { count: usersSummary.data?.queues?.pending_admin_invitations, overdue: 0 },
    security_alerts: queueSummary.data?.security_alerts,
  }), [navigation, queueSummary.data, usersSummary.data])
  return { navigation: withCounts, queueSummary: queueSummary.data }
}

/**
 * Khung cổng quản trị trên AppShell (như workspace NTD): menu theo quyền kèm số hàng chờ, thanh
 * trên (tìm trang ⌘K, tạo mới, chuông hàng chờ, tài khoản) và dải thông báo hệ thống. Tiêu đề,
 * nút quay lại và hành động chính của từng trang do chính trang đặt trong PageHeader.
 */
export default function AdminWorkspaceLayout() {
  const { user, logout } = useSession()
  const adminAccess = useAdminAccess(user)
  const { pathname, search } = useLocation()
  const isAdmin = user?.role === 'admin'
  const baseNavigation = useMemo(
    () => buildAdminNavigation(ADMIN_NAVIGATION, ADMIN_ROUTES, adminAccess),
    [adminAccess],
  )
  const { navigation, queueSummary } = useQueueBadges(baseNavigation, isAdmin)
  // Sidebar ẩn hàng chờ trống; ⌘K vẫn tìm được mọi trang.
  const sidebarNavigation = useMemo(() => hideEmptyGroups(navigation), [navigation])
  const navItems = useMemo(() => toNavItems(sidebarNavigation), [sidebarNavigation])
  const destinations = useMemo(() => flattenAdminNavigation(navigation), [navigation])
  const activeKey = findActiveAdminNavigation(sidebarNavigation, pathname, search)?.key
  const defaultOpenKey = sidebarNavigation.find((node) => node.defaultOpen)?.key
  const palette = useAdminCommandPalette({ enabled: isAdmin })
  const isSuperuser = Boolean(adminAccess?.isSuperuser)

  return (
    <>
      {isAdmin && <AdminReauthGate />}
      <AppShell
        data-testid="admin-workspace"
        tone="dark"
        storageKey="procv_admin_sidebar_collapsed"
        brand={<AdminBrand />}
        brandCompact={<AdminBrand compact />}
        nav={<NavMenu items={navItems} activeKey={activeKey} defaultOpenKey={defaultOpenKey} accordion />}
        topbarStart={<AdminSearchButton onClick={palette.openPalette} />}
        topbar={(
          <>
            <AdminCreateMenu isSuperuser={isSuperuser} />
            <AdminQueueBell summary={queueSummary} />
            <AdminAccountMenu user={user} onLogout={logout} />
          </>
        )}
        banner={<AnnouncementStrip surface={ANNOUNCEMENT_SURFACES.ADMIN_WORKSPACE} path={pathname} />}
      >
        <Suspense fallback={<LoadingState fill delay={150} />}><Outlet context={{ adminAccess }} /></Suspense>
      </AppShell>
      {palette.mounted && (
        <Suspense fallback={null}>
          <AdminCommandPalette open={palette.open} destinations={destinations} isSuperuser={isSuperuser} onClose={palette.closePalette} />
        </Suspense>
      )}
    </>
  )
}
