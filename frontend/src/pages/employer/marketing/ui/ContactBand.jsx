import { MailIcon, PhoneIcon } from 'lucide-react'
import { telHref, useSupportContacts } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'

function ContactCard({ icon, label, value, href }) {
  return (
    <a
      href={href}
      className="flex items-center gap-4 rounded-xl border border-white/15 bg-white/10 p-5 transition hover:bg-white/20"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-lg text-[var(--brand-primary)]">
        {icon}
      </span>
      <span>
        <span className="block text-sm text-white/70">{label}</span>
        <span className="block text-lg font-bold text-white">{value}</span>
      </span>
    </a>
  )
}

// Band liên hệ cuối trang: hotline 2 miền + email, dữ liệu từ site settings.
export default function ContactBand() {
  const { hotlineNorth, hotlineSouth, email } = useSupportContacts()
  if (!hotlineNorth && !hotlineSouth && !email) return null

  return (
    <section className="bg-[var(--brand-primary-hover)]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold text-white md:text-3xl">{m.marketing_contact_band_title()}</h2>
          <p className="mt-3 leading-7 text-white/80">{m.marketing_contact_band_subtitle()}</p>
        </div>
        <div className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hotlineNorth && (
            <ContactCard icon={<PhoneIcon />} label={m.marketing_footer_hotline_north()} value={hotlineNorth} href={telHref(hotlineNorth)} />
          )}
          {hotlineSouth && (
            <ContactCard icon={<PhoneIcon />} label={m.marketing_footer_hotline_south()} value={hotlineSouth} href={telHref(hotlineSouth)} />
          )}
          {email && (
            <ContactCard icon={<MailIcon />} label={m.marketing_contact_band_support_email()} value={email} href={`mailto:${email}`} />
          )}
        </div>
      </div>
    </section>
  )
}
