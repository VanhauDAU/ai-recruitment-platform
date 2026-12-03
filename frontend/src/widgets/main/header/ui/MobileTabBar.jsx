import { BookOpenIcon, FileSearchIcon, HouseIcon, UserIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useLoginPrompt } from '@/features/common/account/auth'
import { ACCOUNT_ROOT } from '@/entities/account/account'
import { useSession } from '@/entities/account/session'
import { useHideOnScroll } from '@/shared/hooks/use-hide-on-scroll'
import { EMPLOYER_PORTAL_URL, HOME_BY_ROLE } from '@/shared/config/portals'
import { Avatar, Button, Sheet } from '@/shared/ui/core'
import { CandidateAccountPanel } from './CandidateUserMenu'
import { HEADER_NAVIGATION, isMenuActive } from '../model/header-navigation-config'
import { m } from '@/shared/config/i18n'

const [JOBS_MENU, CV_MENU] = HEADER_NAVIGATION
const BODY_CLASS = 'has-mobile-tab-bar'
const HIDDEN_BODY_CLASS = 'mobile-tab-bar-hidden'

const TABS = [
  { key: 'home', label: m.candidate_tab_home(), to: '/', icon: <HouseIcon />, activeIcon: <HouseIcon fill="currentColor" />, isActive: (path) => path === '/' },
  { key: 'jobs', label: m.candidate_tab_jobs(), to: JOBS_MENU.to, icon: <FileSearchIcon />, isActive: (path) => isMenuActive(JOBS_MENU, path) },
  { key: 'cv', label: m.candidate_tab_create_cv(), to: CV_MENU.to, featured: true, isActive: (path) => isMenuActive(CV_MENU, path) },
  { key: 'handbook', label: m.candidate_tab_handbook(), to: '/blog', icon: <BookOpenIcon />, activeIcon: <BookOpenIcon fill="currentColor" />, isActive: (path) => path.startsWith('/blog') },
]

// `mobile-tab--active` vẽ viên kính bo tròn sau icon + nhãn (index.css).
const tabClass = (active) => `mobile-tab flex h-full flex-col items-center justify-center gap-0.5 text-[11px] leading-4 transition-colors ${
  active ? 'mobile-tab--active font-semibold !text-[var(--brand-primary)]' : 'font-medium !text-slate-500'
}`

// Bấm tab của chính trang đang mở: URL không đổi nên ScrollRestorationGuard (App.jsx)
// không chạy — tự cuộn lên đầu như thanh tab của app gốc.
function scrollToTopIfCurrent(to, pathname) {
  if (to === pathname) window.scrollTo({ top: 0, behavior: 'smooth' })
}

function FeaturedTab({ tab, active, pathname }) {
  return (
    // Nút nổi chỉ có chữ "CV"; tên đầy đủ ("Tạo CV") cho trình đọc màn hình qua aria-label.
    <Link to={tab.to} aria-label={tab.label} aria-current={active ? 'page' : undefined} onClick={() => scrollToTopIfCurrent(tab.to, pathname)} className={tabClass(false)}>
      <span aria-hidden className="absolute -top-[18px] left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border-4 border-white bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-hover)] text-xl font-extrabold tracking-tight text-white shadow-lg shadow-[var(--brand-primary)]/40 transition active:scale-95">
        CV
      </span>
    </Link>
  )
}

function AccountSheetContent({ user, isAuthenticated, logout, onClose }) {
  const navigate = useNavigate()
  const { promptLogin } = useLoginPrompt()
  const go = (path) => { onClose(); navigate(path) }

  if (user?.role === 'candidate') return <CandidateAccountPanel user={user} logout={logout} onClose={onClose} />
  if (isAuthenticated) {
    return (
      <div className="flex flex-col gap-2 p-4">
        <Button block size="lg" shape="round" variant="primary" onClick={() => go(HOME_BY_ROLE[user?.role] || '/')}>{m.candidate_account_dashboard()}</Button>
        <Button block size="lg" shape="round" onClick={() => { onClose(); logout() }}>{m.candidate_account_logout()}</Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2 p-4">
      <p className="mb-1 text-sm text-slate-500">{m.candidate_account_guest_hint()}</p>
      <Button block size="lg" shape="round" variant="primary" onClick={() => { onClose(); promptLogin() }}>{m.candidate_account_sign_in()}</Button>
      <Button block size="lg" shape="round" onClick={() => go('/dang-ky')}>{m.candidate_account_sign_up()}</Button>
      <a href={EMPLOYER_PORTAL_URL} className="mt-1 text-center text-sm font-semibold !text-[var(--brand-primary)]">
        {m.candidate_account_employer_cta()}
      </a>
    </div>
  )
}

/**
 * Thanh điều hướng đáy cho màn hẹp (< md). Ẩn khi trang có thanh hành động
 * riêng (`body.has-bottom-action-bar`); gắn `body.has-mobile-tab-bar` để nút
 * nổi và dock so sánh tự nâng lên qua `--page-bottom-bar-height`.
 */
export default function MobileTabBar() {
  const { pathname } = useLocation()
  const { user, isAuthenticated, logout } = useSession()
  const [accountOpen, setAccountOpen] = useState(false)
  const accountActive = accountOpen || pathname.startsWith(ACCOUNT_ROOT)
  // Cuộn xuống thì thu thanh xuống dưới mép màn, cuộn lên thì hiện lại (như header).
  const hidden = !useHideOnScroll() && !accountOpen

  useEffect(() => {
    document.body.classList.add(BODY_CLASS)
    return () => document.body.classList.remove(BODY_CLASS)
  }, [])

  // Sang trang khác thì đóng tấm tài khoản ngay trong lần vẽ này.
  const [accountPath, setAccountPath] = useState(pathname)
  if (accountPath !== pathname) {
    setAccountPath(pathname)
    setAccountOpen(false)
  }

  // Nút nổi (góp ý, hỗ trợ, dock so sánh) hạ xuống theo qua --page-bottom-bar-height.
  useEffect(() => {
    document.body.classList.toggle(HIDDEN_BODY_CLASS, hidden)
    return () => document.body.classList.remove(HIDDEN_BODY_CLASS)
  }, [hidden])

  return (
    <>
      <div aria-hidden className="mobile-tab-bar h-16 md:hidden" />
      <nav
        aria-label={m.candidate_tab_nav_label()}
        className={`mobile-tab-bar mobile-tab-bar--fixed${hidden ? ' is-hidden' : ''} fixed inset-x-0 bottom-0 z-40 bg-white pb-[env(safe-area-inset-bottom)] [filter:drop-shadow(0_-2px_8px_rgba(15,23,42,0.08))] md:hidden`}
      >
        <span aria-hidden className="absolute -top-[26px] left-1/2 h-[72px] w-[72px] -translate-x-1/2 rounded-full bg-white" />
        <ul className="relative grid h-16 grid-cols-5">
          {TABS.map((tab) => {
            const active = tab.isActive(pathname)
            return (
              <li key={tab.key} className="relative">
                {tab.featured ? <FeaturedTab tab={tab} active={active} pathname={pathname} /> : (
                  <Link to={tab.to} aria-current={active ? 'page' : undefined} onClick={() => scrollToTopIfCurrent(tab.to, pathname)} className={tabClass(active)}>
                    <span aria-hidden className="text-xl leading-none">{active && tab.activeIcon ? tab.activeIcon : tab.icon}</span>
                    {tab.label}
                  </Link>
                )}
              </li>
            )
          })}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={accountOpen}
              onClick={() => setAccountOpen(true)}
              className={`${tabClass(accountActive)} w-full cursor-pointer`}
            >
              {isAuthenticated ? (
                <Avatar
                  size={22}
                  src={user?.avatar_url || undefined}
                  icon={<UserIcon />}
                  className={accountActive ? 'ring-2 ring-[var(--brand-primary)]' : ''}
                />
              ) : <span aria-hidden className="text-xl leading-none"><UserIcon /></span>}
              {m.candidate_tab_account()}
            </button>
          </li>
        </ul>
      </nav>

      <Sheet side="bottom" flush
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        title={<span className="text-base font-bold text-slate-800">{m.candidate_tab_account()}</span>}
      >
        <AccountSheetContent
          user={user}
          isAuthenticated={isAuthenticated}
          logout={logout}
          onClose={() => setAccountOpen(false)}
        />
      </Sheet>
    </>
  )
}
