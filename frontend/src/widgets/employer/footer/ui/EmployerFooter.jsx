import { ArrowRightIcon, MailIcon, MapPinIcon, PhoneIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CookieSettingsButton } from '@/features/common/privacy/cookie-consent'
import { useSession } from '@/entities/account/session'
import { BrandLogo, DEFAULT_SITE_SETTINGS, settingText, telHref, useSiteSettings, useSupportContacts } from '@/entities/system/site-settings'
import { employerAppPath, employerMarketingPath, HOME_BY_ROLE, MAIN_PORTAL_URL, mainSitePath } from '@/shared/config/portals'
import { m } from '@/shared/config/i18n'
import { LinkButton } from '@/shared/ui/core'
import BrandIcon from '@/shared/ui/icons/BrandIcon'
import './employer-footer.css'

function FooterLink({ href, children }) {
  if (href.startsWith('/') && !href.startsWith('//')) return <Link to={href} className="mk-footer__link">{children}</Link>
  return <a href={href} className="mk-footer__link">{children}</a>
}

function ContactRow({ icon, href, children }) {
  const content = (
    <>
      <span className="mk-footer__contact-icon" aria-hidden>{icon}</span>
      <span>{children}</span>
    </>
  )
  return href
    ? <a href={href} className="mk-footer__contact">{content}</a>
    : <span className="mk-footer__contact">{content}</span>
}

export default function EmployerFooter() {
  const { settings, siteName } = useSiteSettings()
  const { isAuthenticated, user } = useSession()
  const isEmployer = isAuthenticated && user?.role === 'employer'

  const { hotlineNorth, hotlineSouth, email } = useSupportContacts()
  const [year] = useState(() => new Date().getFullYear())
  const address = settingText(settings.contact_address)
  const companyName = settingText(settings.footer_company_name)
  const businessLicense = settingText(settings.footer_business_license)
  const copyright = settingText(settings.footer_copyright, DEFAULT_SITE_SETTINGS.footer_copyright)
    .replaceAll('{year}', String(year))
    .replaceAll('{site_name}', siteName)

  const marketingLinks = [
    { label: m.marketing_nav_about(), href: employerMarketingPath('/gioi-thieu') },
    { label: m.marketing_nav_services(), href: employerMarketingPath('/dich-vu') },
    { label: m.marketing_nav_contact(), href: employerMarketingPath('/lien-he') },
    { label: m.marketing_nav_post_job(), href: employerAppPath('/dang-ky') },
  ]
  const candidateLinks = [
    { label: m.marketing_footer_candidate_portal(), href: MAIN_PORTAL_URL },
    { label: m.marketing_footer_create_cv(), href: mainSitePath('/mau-cv') },
  ]

  const socials = useMemo(() => [
    { label: 'Facebook', href: settingText(settings.footer_facebook_url), icon: <BrandIcon brand="facebook" /> },
    { label: 'LinkedIn', href: settingText(settings.footer_linkedin_url), icon: <BrandIcon brand="linkedin" /> },
    { label: 'YouTube', href: settingText(settings.footer_youtube_url), icon: <BrandIcon brand="youtube" /> },
    { label: 'TikTok', href: settingText(settings.footer_tiktok_url), icon: <BrandIcon brand="tiktok" /> },
  ].filter((item) => item.href && settings.footer_show_socials !== false), [settings])

  return (
    <footer className="mk-footer">
      <div className="mk-footer__inner">
        <section className="mk-footer__cta" aria-labelledby="mk-footer-cta-title">
          <div>
            <h2 id="mk-footer-cta-title" className="mk-footer__cta-title">{m.marketing_footer_cta_title()}</h2>
            <p className="mk-footer__cta-text">{m.marketing_footer_cta_text()}</p>
          </div>
          <div className="mk-footer__cta-actions">
            <LinkButton
              to={isEmployer ? HOME_BY_ROLE.employer : employerAppPath('/dang-ky')}
              variant="primary"
              iconRight={<ArrowRightIcon aria-hidden />}
            >
              {isEmployer ? m.marketing_nav_go_to_dashboard() : m.marketing_nav_post_job()}
            </LinkButton>
            <LinkButton to={employerMarketingPath('/lien-he')} className="mk-footer__cta-secondary">{m.marketing_nav_contact()}</LinkButton>
          </div>
        </section>

        <div className="mk-footer__grid">
          <div className="mk-footer__about">
            <BrandLogo dark to={employerMarketingPath('')} variant="full" className="inline-flex" imageClassName="h-10 max-w-[190px]" />
            <p className="mk-footer__tagline">{m.marketing_footer_tagline()}</p>
            {socials.length > 0 && (
              <div>
                <h2 className="mk-footer__heading">{m.marketing_footer_connect_with()}</h2>
                <div className="mk-footer__socials">
                  {socials.map((social) => (
                    <a key={social.label} href={social.href} target="_blank" rel="noreferrer" aria-label={social.label} className="mk-footer__social">
                      {social.icon}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          <nav aria-label={m.marketing_footer_for_employers()}>
            <h2 className="mk-footer__heading">{m.marketing_footer_for_employers()}</h2>
            <ul className="mk-footer__links">
              {marketingLinks.map((link) => <li key={link.href}><FooterLink href={link.href}>{link.label}</FooterLink></li>)}
            </ul>
          </nav>

          <nav aria-label={m.marketing_footer_for_candidates()}>
            <h2 className="mk-footer__heading">{m.marketing_footer_for_candidates()}</h2>
            <ul className="mk-footer__links">
              {candidateLinks.map((link) => <li key={link.href}><FooterLink href={link.href}>{link.label}</FooterLink></li>)}
            </ul>
          </nav>

          {settings.footer_show_contact !== false && (
            <div>
              <h2 className="mk-footer__heading">{m.marketing_footer_contact_title()}</h2>
              <div className="mk-footer__contacts">
                {hotlineNorth && (
                  <ContactRow icon={<PhoneIcon />} href={telHref(hotlineNorth)}>
                    {m.marketing_footer_hotline_north()}: <strong>{hotlineNorth}</strong>
                  </ContactRow>
                )}
                {hotlineSouth && (
                  <ContactRow icon={<PhoneIcon />} href={telHref(hotlineSouth)}>
                    {m.marketing_footer_hotline_south()}: <strong>{hotlineSouth}</strong>
                  </ContactRow>
                )}
                {email && <ContactRow icon={<MailIcon />} href={`mailto:${email}`}>{email}</ContactRow>}
                {address && <ContactRow icon={<MapPinIcon />}>{address}</ContactRow>}
              </div>
            </div>
          )}
        </div>

        <div className="mk-footer__bottom">
          <div>
            {companyName && <p className="mk-footer__company">{companyName}</p>}
            {businessLicense && <p className="mk-footer__license">{businessLicense}</p>}
            <p>{copyright}</p>
          </div>
          <div className="mk-footer__legal">
            <a href={mainSitePath('/chinh-sach-bao-mat')} className="mk-footer__link">{m.privacy_policy_title()}</a>
            <a href={mainSitePath('/chinh-sach-cookie')} className="mk-footer__link">{m.account_cookie_policy()}</a>
            <CookieSettingsButton className="mk-footer__link" />
          </div>
        </div>
      </div>
    </footer>
  )
}
