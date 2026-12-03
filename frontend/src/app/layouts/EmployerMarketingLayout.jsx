import { MenuIcon, PhoneIcon } from 'lucide-react'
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
import '@/shared/ui/theme/workspace-utilities.css'
import './employer-marketing.css'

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
    <nav className={className} aria-label={m.marketing_nav_menu_title()}>
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.key} to={item.to} end={item.end} onClick={onNavigate} className="mk-nav__link">
          {item.label()}
        </NavLink>
      ))}
    </nav>
  )
}

/** Hotline dạng chip: nhãn nhỏ phía trên số để người xem biết gọi để làm gì. */
function HotlineChip({ phone }) {
  return (
    <SupportContact phone={phone} icon={false} className="mk-hotline">
      <span className="mk-hotline__icon" aria-hidden><PhoneIcon /></span>
      <span className="mk-hotline__text">
        <span className="mk-hotline__label">{m.marketing_nav_hotline()}</span>
        <span className="mk-hotline__number">{phone}</span>
      </span>
    </SupportContact>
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
      <LinkButton to={employerAppPath('/dang-nhap')} variant="ghost" block={block} onClick={closeMenu}>{m.marketing_nav_login()}</LinkButton>
      <LinkButton to={employerAppPath('/dang-ky')} variant="primary" block={block} onClick={closeMenu}>{m.marketing_nav_post_job()}</LinkButton>
    </>
  ))

  return (
    <div className="min-h-screen bg-surface text-fg">
      <header className="mk-header">
        <div className="mk-header__inner">
          <BrandLogo to={employerMarketingPath('')} variant="full" className="mk-header__brand" imageClassName="h-8 max-w-[150px] sm:h-9 sm:max-w-[176px]" />
          <NavLinks className="mk-nav" />
          <div className="mk-header__actions">
            {hotlineNorth && <span className="mk-only-xl"><HotlineChip phone={hotlineNorth} /></span>}
            <span className="mk-only-sm"><LanguageSwitcher /></span>
            <span className="mk-header__divider mk-only-md" aria-hidden />
            <span className="mk-header__auth mk-only-md">{authButtons(false)}</span>
            {/* Điện thoại: lối đăng nhập luôn hiện, không phải mở menu mới thấy. */}
            {!isEmployer && (
              <span className="mk-below-md">
                <LinkButton to={employerAppPath('/dang-nhap')} size="sm">{m.marketing_nav_login()}</LinkButton>
              </span>
            )}
            <span className="mk-below-lg">
              <IconButton label={m.marketing_nav_open_menu()} variant="secondary" onClick={() => setMenuOpen(true)}>
                <MenuIcon aria-hidden />
              </IconButton>
            </span>
          </div>
        </div>
      </header>

      <Sheet open={menuOpen} onClose={closeMenu} title={m.marketing_nav_menu_title()}>
        <div className="flex flex-col gap-8">
          <NavLinks className="mk-nav mk-nav--stacked" onNavigate={closeMenu} />
          <div className="flex flex-col gap-3">{authButtons(true)}</div>
          <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
            {hotlineNorth ? <HotlineChip phone={hotlineNorth} /> : <span />}
            <LanguageSwitcher />
          </div>
        </div>
      </Sheet>

      <AnnouncementStrip
        surface={ANNOUNCEMENT_SURFACES.EMPLOYER_MARKETING}
        path={pathname}
        locale={language}
        verificationPath={employerAppPath('/xac-thuc-email')}
        stickyOffset="4.25rem"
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
