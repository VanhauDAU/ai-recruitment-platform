import { CircleHelpIcon, LogOutIcon, MessageCircleIcon, PlusIcon, SearchIcon, SettingsIcon } from 'lucide-react'
import { Suspense } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import { useSession } from '@/entities/account/session'
import { useConnectUnreadCount } from '@/entities/messaging/conversation'
import { BrandLogo, useSiteSettings } from '@/entities/system/site-settings'
import {
  getEmployerAccountVerificationLevel,
  isEmployerVerificationInvalidated,
} from '@/features/employer/account/verify-employer-account'
import { LanguageSwitcher } from '@/features/common/preferences/switch-language'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import { EmployerNotificationBell } from '@/widgets/employer/notification-center'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_ACCOUNT_SETTINGS_URL, employerAppPath } from '@/shared/config/portals'
import { Avatar, CountBadge, LinkButton, LoadingState, Menu, Popover, Tooltip } from '@/shared/ui/core'
import { AppShell, NavMenu } from '@/shared/ui/layout'
import { useShell } from '@/shared/ui/layout/shell-context'
import EmployerAccountVerificationPopover from './EmployerAccountVerificationPopover'
import { employerNavItems, employerSelectedMenuKey } from './EmployerWorkspaceNavigation'
import useUnreadApplicationCount from './use-unread-application-count'
import '@/shared/ui/theme/employer-portal.css'
import './employer-workspace.css'

/** Tài khoản ở đầu sidebar: tên, mã NTD, cấp xác thực (bấm để xem các bước). */
function SidebarAccount({ user, verification, level }) {
  const { collapsed } = useShell()
  const name = user?.full_name || m.employer_workspace_employer_fallback_name()
  if (collapsed) {
    return (
      <Tooltip content={name} side="right">
        <Link to={EMPLOYER_ACCOUNT_SETTINGS_URL} className="ew-account ew-account--rail" aria-label={m.employer_workspace_title_account_info()}>
          <Avatar src={user?.avatar_url} name={name} size="sm" />
        </Link>
      </Tooltip>
    )
  }
  return (
    <div className="ew-account">
      <Link to={EMPLOYER_ACCOUNT_SETTINGS_URL} className="ew-account__identity" aria-label={m.employer_workspace_title_account_info()}>
        <Avatar src={user?.avatar_url} name={name} size="md" />
        <span className="ew-account__text">
          <strong>{name}</strong>
          {user?.public_id && <span>{m.employer_workspace_employer_code({ code: user.public_id })}</span>}
        </span>
      </Link>
      <Popover
        side="right"
        align="end"
        width={320}
        title={m.employer_workspace_verification_level_label()}
        trigger={(
          <button type="button" className="ew-account__level" aria-label={m.employer_workspace_verification_details_button()}>
            {m.employer_workspace_verification_level_label()}
            <strong>{m.employer_workspace_verification_level({ level: level.level, total: level.total })}</strong>
            <CircleHelpIcon aria-hidden />
          </button>
        )}
      >
        <EmployerAccountVerificationPopover verification={verification} level={level} />
      </Popover>
    </div>
  )
}

/**
 * Khung workspace NTD trên AppShell: sidebar điều hướng, thanh trên (đăng tin, tìm CV, Connect,
 * ngôn ngữ, thông báo, tài khoản) và dải thông báo hệ thống. Tiêu đề, nút quay lại và hành
 * động chính của từng trang do chính trang đặt trong PageHeader.
 */
export default function EmployerWorkspaceLayout() {
  const { user, logout } = useSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile: profileData, profileQuery, readiness, isAccessError, isChecking } = useEmployerReadiness()
  const profile = profileData || {}
  const verification = profile.onboarding || {}
  const verificationCase = profile.verification_case || {}
  const effectiveVerification = isEmployerVerificationInvalidated(verificationCase)
    ? { ...verification, business_doc_approved: false, representative_verified: false }
    : verification
  const level = getEmployerAccountVerificationLevel(
    verification,
    verificationCase,
    profile.account_verification ?? profile.employer_account_level,
  )
  const candidateAccess = Boolean(readiness.candidateDataAccess)
  const unreadApplications = useUnreadApplicationCount(candidateAccess)
  const connectEnabled = useSiteSettings().settings.connect_enabled === true && candidateAccess
  const unreadConversations = useConnectUnreadCount('employer', { enabled: connectEnabled })
  const name = user?.full_name || user?.email || ''

  return (
    <AppShell
      data-testid="employer-workspace"
      tone="dark"
      storageKey="employer-sidebar-collapsed"
      brand={<BrandLogo dark to={employerAppPath('/tong-quan')} className="ew-brand" imageClassName="h-7 max-w-[140px]" textClassName="text-sm" />}
      brandCompact={<BrandLogo variant="icon" to={employerAppPath('/tong-quan')} className="ew-brand" imageClassName="h-8 w-8 rounded-lg" />}
      sidebarHeader={<SidebarAccount user={user} verification={effectiveVerification} level={level} />}
      nav={<NavMenu items={employerNavItems({ unreadApplications })} activeKey={employerSelectedMenuKey(pathname)} />}
      topbar={(
        <>
          <LinkButton to={employerAppPath('/tin-tuyen-dung/tao-moi')} variant="primary" size="sm" icon={<PlusIcon aria-hidden />} className="ew-topbar__wide">
            {m.employer_workspace_topbar_post_job()}
          </LinkButton>
          <LinkButton to={employerAppPath('/tim-ung-vien')} variant="ghost" size="sm" icon={<SearchIcon aria-hidden />} className="ew-topbar__wide">
            {m.employer_workspace_topbar_search_cv()}
          </LinkButton>
          {connectEnabled && (
            // Nút thương hiệu "ProCV Connect": chữ hiện sẵn nên không cần Tooltip; dưới 640px chỉ còn icon.
            <Link
              to={employerAppPath('/procv-connect')}
              className="ew-connect"
              aria-label={unreadConversations ? m.connect_open_inbox_unread({ count: unreadConversations }) : m.connect_open_inbox()}
            >
              <MessageCircleIcon aria-hidden className="ew-connect__icon" fill="currentColor" strokeWidth={1.5} />
              <span className="ew-connect__label" aria-hidden><strong>ProCV</strong> Connect</span>
              <CountBadge count={unreadConversations} className="ew-connect__count" aria-hidden />
            </Link>
          )}
          <EmployerNotificationBell />
          <LanguageSwitcher />
          <Menu
            trigger={(
              <button type="button" className="ew-topbar__account" aria-label={m.employer_workspace_open_account_menu()}>
                <Avatar src={user?.avatar_url} name={name} size="sm" />
              </button>
            )}
            items={[
              { key: 'who', type: 'group', label: name, items: [
                { key: 'settings', label: m.employer_workspace_nav_account_settings(), icon: <SettingsIcon aria-hidden />, onSelect: () => navigate(EMPLOYER_ACCOUNT_SETTINGS_URL) },
                { key: 'logout', label: m.employer_workspace_sign_out(), icon: <LogOutIcon aria-hidden />, danger: true, onSelect: logout },
              ] },
            ]}
          />
        </>
      )}
      banner={(
        <AnnouncementStrip
          surface={ANNOUNCEMENT_SURFACES.EMPLOYER_WORKSPACE}
          path={pathname}
          verificationPath={employerAppPath('/xac-thuc-email')}
          employerProfile={profile}
          employerProfileReady={profileQuery.isSuccess}
          employerReadiness={readiness}
          employerReadinessReady={!isChecking && !isAccessError}
        />
      )}
    >
      {/* Trang con tải lười: linh vật chờ ngay trong vùng nội dung, khung vẫn giữ nguyên. */}
      <Suspense fallback={<LoadingState fill delay={150} />}><Outlet /></Suspense>
    </AppShell>
  )
}
