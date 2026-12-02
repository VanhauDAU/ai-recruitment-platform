import { MenuIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { EmailVerificationBanner } from '@/features/common/account/auth'
import { LanguageSwitcher } from '@/features/common/preferences/switch-language'
import { ANNOUNCEMENT_SURFACES } from '@/entities/content/announcement'
import { useSession } from '@/entities/account/session'
import { BrandLogo, SupportContact, useSupportContacts } from '@/entities/system/site-settings'
import { EmployerFooter } from '@/widgets/employer/footer'
import { AnnouncementStrip } from '@/widgets/common/announcement-strip'
import { employerAppPath, employerMarketingPath, HOME_BY_ROLE } from '@/shared/config/portals'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import { getLocale, m } from '@/shared/config/i18n'
import { IconButton, LinkButton, Sheet } from '@/shared/ui/core'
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
              ? 'relative font-semibold text-brand-strong after:absolute after:-bottom-2 after:left-0 after:h-0.5 after:w-full after:rounded-full after:bg-brand'
              : 'relative font-semibold text-fg-muted transition-colors hover:text-brand-strong'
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
  const { hotlineNorth } = useSupportContacts()
  const [menuOpen, setMenuOpen] = useState(false)
  const isEmployer = isAuthenticated && user?.role === 'employer'
  const closeMenu = () => setMenuOpen(false)

  const authButtons = (block) => (isEmployer ? (
    <LinkButton to={HOME_BY_ROLE.employer} variant="primary" block={block} onClick={closeMenu}>{m.marketing_nav_go_to_dashboard()}</LinkButton>
  ) : (
    <>
      <LinkButton to={employerAppPath('/dang-nhap')} block={block} onClick={closeMenu}>{m.marketing_nav_login()}</LinkButton>
      <LinkButton to={employerAppPath('/dang-ky')} variant="primary" block={block} onClick={closeMenu}>{m.marketing_nav_post_job()}</LinkButton>
    </>
  ))
  const hotline = hotlineNorth && <SupportContact phone={hotlineNorth} className="text-sm font-semibold text-brand-strong" />

  return (
    <div className="min-h-screen bg-surface text-fg">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <BrandLogo to={employerMarketingPath('')} variant="full" className="flex min-w-0 items-center" imageClassName="h-8 max-w-[150px] sm:h-9 sm:max-w-[190px]" />
            <NavLinks className="hidden items-center gap-7 text-sm lg:flex" />
          </div>

          <div className="flex items-center gap-2">
            {hotline && <span className="hidden xl:inline-flex">{hotline}</span>}
            <span className="hidden sm:block"><LanguageSwitcher /></span>
            <div className="hidden items-center gap-2 md:flex">{authButtons(false)}</div>
            {/* Điện thoại: lối đăng nhập luôn hiện, không phải mở menu mới thấy. */}
            {!isEmployer && <LinkButton to={employerAppPath('/dang-nhap')} size="sm" className="md:hidden">{m.marketing_nav_login()}</LinkButton>}
            <IconButton label={m.marketing_nav_open_menu()} variant="secondary" className="lg:hidden" onClick={() => setMenuOpen(true)}>
              <MenuIcon aria-hidden />
            </IconButton>
          </div>
        </div>
      </header>

      <Sheet open={menuOpen} onClose={closeMenu} title={m.marketing_nav_menu_title()}>
        <div className="flex flex-col gap-8">
          <NavLinks className="flex flex-col gap-5 text-base" onNavigate={closeMenu} />
          <div className="flex flex-col gap-3">{authButtons(true)}</div>
          <div className="flex items-center justify-between border-t border-line pt-5">
            {hotline}
            <LanguageSwitcher />
          </div>
        </div>
      </Sheet>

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
