import { CloseOutlined } from '@ant-design/icons'
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, ConfigProvider, Drawer, Layout } from 'antd'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { matchPath, Outlet, useLocation } from 'react-router'
import {
  canAccessAdminRoute,
  useAdminAccess,
} from '@/entities/account/admin-access'
import {
  adminAccountKeys,
  getAdminAccountSummary,
} from '@/entities/account/admin-account'
import { adminDashboardKeys, getAdminQueueSummary } from '@/entities/dashboard/admin-dashboard'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { useSession } from '@/entities/account/session'
import { AdminReauthGate } from '@/features/admin/account/verify-admin-mfa'
import { BrandLogo } from '@/entities/system/site-settings'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import { LoadingState } from '@/shared/ui/core'
import { ADMIN_ROUTES } from '../router/admin/admin-routes.config'
import { ADMIN_NAVIGATION } from '../router/admin/admin-navigation.config'
import {
  buildAdminNavigation,
  findActiveAdminNavigation,
} from '../router/admin/admin-navigation'
import AdminNavigation from './AdminNavigation'
import AdminSidebarFooter from './AdminSidebarFooter'
import AdminTopbar from './AdminTopbar'
import {
  readSidebarPreference,
  saveSidebarPreference,
  SIDEBAR_COLLAPSED_KEY,
} from './admin-sidebar-storage'
import { useAdminCommandPalette } from './use-admin-command-palette'
import { useAdminQueueRealtime } from './use-admin-queue-realtime'
import '@/shared/ui/workspace-page/workspace-page.css'
import './admin-dashboard.css'

const { Sider, Content } = Layout
const AdminCommandPalette = lazy(() => import('./AdminCommandPalette'))

function AdminBrand({ collapsed = false, action = null }) {
  return (
    <div className={`admin-sider__brand ${collapsed ? 'admin-sider__brand--collapsed' : ''}`}>
      <BrandLogo
        dark
        variant={collapsed ? 'icon' : 'full'}
        className={collapsed ? 'justify-center' : 'min-w-0'}
        imageClassName={collapsed ? 'h-8 w-8 rounded-lg' : 'h-8 max-w-[148px]'}
        textClassName="text-sm"
      />
      {!collapsed && <span className="admin-sider__product">Quản trị hệ thống</span>}
      {action}
    </div>
  )
}

function hasBadgeKey(nodes, badgeKeys) {
  return nodes.some((node) => (
    badgeKeys.includes(node.badgeKey)
    || node.badgeKeys?.some((key) => badgeKeys.includes(key))
    || (node.children && hasBadgeKey(node.children, badgeKeys))
  ))
}

function attachBadgeCounts(nodes, counts) {
  return nodes.map((node) => {
    const children = node.children
      ? attachBadgeCounts(node.children, counts)
      : undefined
    const own = (node.badgeKeys || (node.badgeKey ? [node.badgeKey] : []))
      .map((key) => counts[key])
      .filter(Boolean)
      .reduce((total, item) => ({ count: total.count + Number(item.count || 0), overdue: total.overdue + Number(item.overdue || 0) }), { count: 0, overdue: 0 })
    const sum = (field) => children?.reduce((total, child) => total + Number(child[field] || 0), 0) || 0
    return {
      ...node,
      badgeCount: Number(own?.count || 0) + sum('badgeCount'),
      badgeOverdue: Number(own?.overdue || 0) + sum('badgeOverdue'),
      ...(children ? { children } : {}),
    }
  })
}

function queueBadgeCounts(summary) {
  const counts = Object.fromEntries(
    (summary?.queues || []).map(({ key, count, overdue }) => [key, { count, overdue }]),
  )
  counts.knowledge_overdue = { count: summary?.knowledge_review_overdue || 0, overdue: 0 }
  return counts
}

export default function DashboardLayout() {
  const { user, logout } = useSession()
  const adminAccess = useAdminAccess(user)
  const { pathname, search } = useLocation()
  const mainRef = useRef(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => readSidebarPreference(SIDEBAR_COLLAPSED_KEY, false) === true,
  )
  const [sidebarPeek, setSidebarPeek] = useState(false)
  const [sidebarPeekGroup, setSidebarPeekGroup] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const availableRoutes = useMemo(() => user?.role === 'admin'
    ? ADMIN_ROUTES
      .filter(
        (route) => canAccessAdminRoute(route, adminAccess),
      )
      .map((route) => ({
        ...route,
        path: adminPath(route.segment),
      }))
    : [], [adminAccess, user?.role])
  const navigation = useMemo(
    () => buildAdminNavigation(ADMIN_NAVIGATION, ADMIN_ROUTES, adminAccess),
    [adminAccess],
  )
  const isAdmin = user?.role === 'admin'
  // Socket mở thì hàng chờ đổi là được báo ngay; polling chỉ còn là dự phòng.
  useAdminQueueRealtime(isAdmin)
  const live = useRealtimeOpen()
  const fallbackPoll = live ? false : 30_000
  const usersSummaryParams = useMemo(() => ({ scope: 'users' }), [])
  const needsUsersSummary = hasBadgeKey(navigation, ['admin_invitations'])
  const usersSummary = useQuery({
    queryKey: adminAccountKeys.summary(usersSummaryParams),
    queryFn: ({ signal }) => getAdminAccountSummary(usersSummaryParams, { signal }),
    enabled: isAdmin && needsUsersSummary,
    refetchInterval: fallbackPoll,
    refetchOnWindowFocus: 'always',
    staleTime: 10_000,
  })
  const queueSummary = useQuery({
    queryKey: adminDashboardKeys.queues,
    queryFn: ({ signal }) => getAdminQueueSummary({ signal }),
    enabled: isAdmin,
    refetchInterval: fallbackPoll,
    refetchOnWindowFocus: 'always',
    staleTime: 10_000,
  })
  // Approving or rejecting anything should update the badges right away, not
  // on the next poll: refresh the queue counts whenever writes settle.
  const queryClient = useQueryClient()
  const mutating = useIsMutating()
  const wasMutating = useRef(false)
  useEffect(() => {
    if (wasMutating.current && !mutating) {
      queryClient.invalidateQueries({ queryKey: adminDashboardKeys.queues })
    }
    wasMutating.current = mutating > 0
  }, [mutating, queryClient])
  const navigationWithBadges = useMemo(() => attachBadgeCounts(navigation, {
    ...queueBadgeCounts(queueSummary.data),
    admin_invitations: { count: usersSummary.data?.queues?.pending_admin_invitations, overdue: 0 },
    security_alerts: queueSummary.data?.security_alerts,
  }), [navigation, queueSummary.data, usersSummary.data])
  const palette = useAdminCommandPalette({ enabled: user?.role === 'admin' })
  const openSearch = () => {
    setMobileNavOpen(false)
    setSidebarPeek(false)
    palette.openPalette()
  }
  const currentRoute = [...availableRoutes]
    .sort((left, right) => right.path.length - left.path.length)
    .find((item) => matchPath({ path: item.path, end: true }, pathname))
  const activeLeaf = findActiveAdminNavigation(navigation, pathname, search)
  const currentTitle = currentRoute?.segment.includes(':')
    ? currentRoute.title
    : activeLeaf?.label || currentRoute?.title
  const breadcrumb = !activeLeaf
    ? []
    : currentTitle === activeLeaf.label
      ? activeLeaf.breadcrumb.slice(0, -1)
      : activeLeaf.breadcrumb
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true })
    setMobileNavOpen(false)
    setSidebarPeek(false)
  }, [pathname])

  return (
    <ConfigProvider
      theme={{
        token: {
          borderRadius: 10,
          colorText: '#0f172a',
          colorTextSecondary: '#64748b',
          colorBorder: '#e2e8f0',
          controlHeight: 40,
        },
      }}
    >
      {isAdmin && <AdminReauthGate />}
      <Layout className="admin-shell">
        <a className="admin-skip-link" href="#admin-main">{m.admin_skip_nav()}</a>
        <Sider
          className="admin-sider"
          width={280}
          collapsedWidth={80}
          collapsed={sidebarCollapsed}
          trigger={null}
          onMouseEnter={() => sidebarCollapsed && setSidebarPeek(true)}
          onFocusCapture={() => sidebarCollapsed && setSidebarPeek(true)}
        >
          <AdminBrand collapsed={sidebarCollapsed} />
          <AdminNavigation
            navigation={navigationWithBadges}
            pathname={pathname}
            search={search}
            collapsed={sidebarCollapsed}
            onOpenSearch={openSearch}
            onRequestExpand={(key) => {
              setSidebarPeekGroup(key)
              setSidebarPeek(true)
            }}
          />
          {sidebarCollapsed && sidebarPeek && (
            <div
              className="admin-sider__peek"
              onMouseLeave={() => setSidebarPeek(false)}
            >
              <AdminNavigation
                navigation={navigationWithBadges}
                pathname={pathname}
                search={search}
                onOpenSearch={openSearch}
                requestedOpenKey={sidebarPeekGroup}
                onNavigate={() => setSidebarPeek(false)}
              />
            </div>
          )}
          <AdminSidebarFooter user={user} logout={logout} collapsed={sidebarCollapsed} />
        </Sider>

        <Drawer
          open={mobileNavOpen}
          placement="left"
          size={320}
          closable={false}
          onClose={() => setMobileNavOpen(false)}
          styles={{ body: { padding: 0 } }}
        >
          <div className="admin-sider admin-sider--drawer">
            <AdminBrand
              action={(
                <Button
                  aria-label="Đóng điều hướng"
                  className="admin-sider__close"
                  icon={<CloseOutlined />}
                  onClick={() => setMobileNavOpen(false)}
                  type="text"
                />
              )}
            />
            <AdminNavigation
              navigation={navigationWithBadges}
              pathname={pathname}
              search={search}
              mobile
              onOpenSearch={openSearch}
              onNavigate={() => setMobileNavOpen(false)}
            />
            <AdminSidebarFooter user={user} logout={logout} onNavigate={() => setMobileNavOpen(false)} />
          </div>
        </Drawer>

        <Layout className="!min-w-0 !bg-transparent">
          <AdminTopbar
            user={user}
            isSuperuser={Boolean(adminAccess?.isSuperuser)}
            breadcrumb={breadcrumb}
            title={currentTitle}
            queueSummary={queueSummary.data}
            sidebarCollapsed={sidebarCollapsed}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onToggleSidebar={() => {
              setSidebarPeek(false)
              saveSidebarPreference(SIDEBAR_COLLAPSED_KEY, !sidebarCollapsed)
              setSidebarCollapsed(!sidebarCollapsed)
            }}
          />
          <AnnouncementStrip
            surface={ANNOUNCEMENT_SURFACES.ADMIN_WORKSPACE}
            path={pathname}
            stickyOffset="var(--admin-topbar-height)"
          />
          <Content className="workspace-content">
            <div id="admin-main" ref={mainRef} tabIndex={-1} className="admin-main workspace-page">
              <Suspense fallback={<LoadingState fill delay={150} />}><Outlet context={{ adminAccess }} /></Suspense>
            </div>
          </Content>
        </Layout>
        {palette.mounted && (
          <Suspense fallback={null}>
            <AdminCommandPalette
              open={palette.open}
              navigation={navigationWithBadges}
              isSuperuser={Boolean(adminAccess?.isSuperuser)}
              onClose={palette.closePalette}
            />
          </Suspense>
        )}
      </Layout>
    </ConfigProvider>
  )
}
