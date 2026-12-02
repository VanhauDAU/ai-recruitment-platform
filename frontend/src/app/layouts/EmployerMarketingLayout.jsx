import { useState } from 'react'
import { MenuOutlined, PhoneOutlined } from '@ant-design/icons'
import { Button, Drawer } from 'antd'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { EmailVerificationBanner } from '@/features/common/account/auth'
import { LanguageSwitcher } from '@/features/common/preferences/switch-language'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { useSession } from '@/entities/account/session'
import { BrandLogo, settingText, useSiteSettings } from '@/entities/system/site-settings'
import { EmployerFooter } from '@/widgets/employer/footer'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import { employerAppPath, employerMarketingPath, HOME_BY_ROLE } from '@/shared/config/portals'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import { getLocale, m } from '@/shared/config/i18n'
import '@/shared/ui/theme/employer-portal.css'

// Tiêu đề tab theo ngôn ngữ đang chọn; route-metadata giữ bản tiếng Việt làm mặc định.
const META_TITLE_BY_PATH = {
  [employerMarketingPath('')]: m.marketing_meta_landing,
  [employerMarketingPath('/gioi-thieu')]: m.marketing_meta_about,
  [employerMarketingPath('/dich-vu')]: m.marketing_meta_services,
  [employerMarketingPath('/lien-he')]: m.marketing_meta_contact,
  [employerMarketingPath('/dieu-khoan-dich-vu')]: m.marketing_meta_terms,
  [employerMarketingPath('/chinh-sach-quyen-rieng')]: m.marketing_meta_privacy,
}

const NAV_ITEMS = [
  { key: 'home', to: employerMarketingPath(''), end: true, label: m.marketing_nav_home },
  { key: 'about', to: employerMarketingPath('/gioi-thieu'), label: m.marketing_nav_about },
  { key: 'services', to: employerMarketingPath('/dich-vu'), label: m.marketing_nav_services },
  { key: 'contact', to: employerMarketingPath('/lien-he'), label: m.marketing_nav_contact },
]

function NavLinks({ className, onNavigate }) {
  return (
    <nav className={className}>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.key}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) => (
            isActive
              ? 'relative cursor-pointer font-bold !text-[var(--brand-primary)] after:absolute after:-bottom-2 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-[var(--brand-primary)]'
              : 'relative cursor-pointer font-semibold !text-slate-600 transition-colors hover:!text-[var(--brand-primary)]'
          )}
        >
          {item.label()}
        </NavLink>
      ))}
    </nav>
  )
}

export default function EmployerMarketingLayout() {
  const language = getLocale()
  const { pathname } = useLocation()
  const metaTitle = META_TITLE_BY_PATH[pathname.replace(/\/+$/, '')]
  useDocumentMetadata(metaTitle ? { title: metaTitle() } : {})
  const { isAuthenticated, user } = useSession()
  const { settings } = useSiteSettings()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  const hotline = settingText(settings.employer_hotline_north, settingText(settings.hotline))
  const isEmployer = isAuthenticated && user?.role === 'employer'
  const closeMenu = () => setMenuOpen(false)

  const authButtons = isEmployer ? (
    <Button type="primary" shape="round" onClick={() => { closeMenu(); navigate(HOME_BY_ROLE.employer) }}>
      {m.marketing_nav_go_to_dashboard()}
    </Button>
  ) : (
    <>
      <Link to={employerAppPath('/dang-nhap')} onClick={closeMenu}>
        <Button shape="round">{m.marketing_nav_login()}</Button>
      </Link>
      <Link to={employerAppPath('/dang-ky')} onClick={closeMenu}>
        <Button type="primary" shape="round">{m.marketing_nav_post_job()}</Button>
      </Link>
    </>
  )

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <BrandLogo to={employerMarketingPath('')} variant="full" className="flex min-w-0 items-center" imageClassName="h-8 max-w-[150px] sm:h-9 sm:max-w-[190px]" />
            <NavLinks className="hidden items-center gap-7 text-sm lg:flex" />
          </div>

          <div className="flex items-center gap-2">
            {hotline && (
              <a
                href={`tel:${hotline.replace(/[^+\d]/g, '')}`}
                className="hidden items-center gap-1.5 text-sm font-bold text-[var(--brand-primary)] xl:flex"
              >
                <PhoneOutlined /> {hotline}
              </a>
            )}
            <span className="hidden sm:block"><LanguageSwitcher /></span>
            <div className="hidden items-center gap-2 md:flex">{authButtons}</div>
            {/* Điện thoại: lối đăng nhập luôn hiện, không phải mở menu mới thấy. */}
            {!isEmployer && (
              <Link to={employerAppPath('/dang-nhap')} className="md:hidden">
                <Button shape="round">{m.marketing_nav_login()}</Button>
              </Link>
            )}
            <button
              type="button"
              aria-label={m.marketing_nav_open_menu()}
              onClick={() => setMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-gray-600 lg:hidden"
            >
              <MenuOutlined />
            </button>
          </div>
        </div>
      </header>

      <Drawer open={menuOpen} onClose={closeMenu} size={300} title={<BrandLogo to={employerMarketingPath('')} variant="full" imageClassName="h-8 max-w-[160px]" />}>
        <NavLinks className="flex flex-col gap-5 text-base text-gray-700" onNavigate={closeMenu} />
        <div className="mt-8 flex flex-col gap-3 [&_.ant-btn]:w-full">{authButtons}</div>
        <div className="mt-8 flex items-center justify-between border-t border-gray-100 pt-5">
          {hotline && (
            <a href={`tel:${hotline.replace(/[^+\d]/g, '')}`} className="flex items-center gap-1.5 text-sm font-bold text-[var(--brand-primary)]">
              <PhoneOutlined /> {hotline}
            </a>
          )}
          <LanguageSwitcher />
        </div>
      </Drawer>

      <AnnouncementStrip
        surface={ANNOUNCEMENT_SURFACES.EMPLOYER_MARKETING}
        path={pathname}
        locale={language}
        verificationPath={employerAppPath('/xac-thuc-email')}
        stickyOffset="4rem"
        legacy={(
          <EmailVerificationBanner
            verificationPath={employerAppPath('/xac-thuc-email')}
          />
        )}
      />

      <main>
        <Outlet />
      </main>

      <EmployerFooter />
    </div>
  )
}
