import { ClockIcon, MailIcon, MapPinIcon, MessageCircleIcon, PhoneIcon } from 'lucide-react'
import { useState } from 'react'
import { settingText, telHref, useSiteSettings, useSupportContacts } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Button, LinkButton } from '@/shared/ui/core'

function InfoRow({ icon, label, value, href }) {
  const Container = href ? 'a' : 'div'
  return (
    <Container
      href={href}
      className="flex items-start gap-3 rounded-xl border border-line bg-surface p-5 transition hover:border-brand"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-gray-500">{label}</span>
        <span className="block break-words font-semibold text-gray-900">{value}</span>
      </span>
    </Container>
  )
}

// Nhấp-để-tải: iframe Google Maps đặt cookie bên thứ ba, nên trang chỉ tải khi
// người xem chủ động mở. Link rút gọn (maps.app.goo.gl) không nhúng được thì mở tab mới.
function ContactMap({ url }) {
  const [open, setOpen] = useState(false)
  const embeddable = /\/maps\/embed|[?&]output=embed/.test(url)

  if (open && embeddable) {
    return (
      <iframe
        src={url}
        title={m.marketing_contact_map_title()}
        className="mt-8 h-72 w-full rounded-2xl border border-gray-200 sm:h-96"
        referrerPolicy="no-referrer-when-downgrade"
      />
    )
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-gray-300 px-4 py-8 text-center">
      {embeddable
        ? <Button icon={<MapPinIcon aria-hidden />} onClick={() => setOpen(true)}>{m.marketing_contact_map_show()}</Button>
        : <LinkButton href={url} icon={<MapPinIcon aria-hidden />}>{m.marketing_contact_map_show()}</LinkButton>}
      <p className="text-xs text-gray-500">{m.marketing_contact_map_note()}</p>
    </div>
  )
}

export default function EmployerContact() {
  const { settings } = useSiteSettings()
  const { hotlineNorth, hotlineSouth, email } = useSupportContacts()
  const address = settingText(settings.contact_address)
  const workingHours = settingText(settings.contact_working_hours)
  const zaloUrl = settingText(settings.contact_zalo_url)
  const messengerUrl = settingText(settings.contact_messenger_url)
  const mapEmbedUrl = settingText(settings.contact_map_embed_url)

  return (
    <>
      <section className="bg-gradient-to-br from-[var(--brand-primary-soft)] via-white to-[var(--brand-primary-soft)]">
        <div className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-6 lg:px-8">
          <span className="rounded-full bg-[var(--brand-primary)]/10 px-4 py-1.5 text-sm font-bold text-[var(--brand-primary-hover)]">
            {m.marketing_contact_hero_eyebrow()}
          </span>
          <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-extrabold text-gray-950 sm:text-4xl md:text-5xl">
            {m.marketing_contact_hero_title()}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-8 text-gray-600">{m.marketing_contact_hero_subtitle()}</p>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold text-gray-950">{m.marketing_contact_info_title()}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {hotlineNorth && (
            <InfoRow icon={<PhoneIcon />} label={m.marketing_footer_hotline_north()} value={hotlineNorth} href={telHref(hotlineNorth)} />
          )}
          {hotlineSouth && (
            <InfoRow icon={<PhoneIcon />} label={m.marketing_footer_hotline_south()} value={hotlineSouth} href={telHref(hotlineSouth)} />
          )}
          {email && <InfoRow icon={<MailIcon />} label={m.marketing_contact_band_support_email()} value={email} href={`mailto:${email}`} />}
          {workingHours && <InfoRow icon={<ClockIcon />} label={m.marketing_contact_band_working_hours()} value={workingHours} />}
          {address && <InfoRow icon={<MapPinIcon />} label={m.marketing_contact_address()} value={address} />}
        </div>

        {(zaloUrl || messengerUrl) && (
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {zaloUrl && (
              <LinkButton href={zaloUrl} icon={<MessageCircleIcon aria-hidden />}>{m.marketing_contact_chat_zalo()}</LinkButton>
            )}
            {messengerUrl && (
              <LinkButton href={messengerUrl} icon={<MessageCircleIcon aria-hidden />}>{m.marketing_contact_chat_messenger()}</LinkButton>
            )}
          </div>
        )}

        {mapEmbedUrl && <ContactMap url={mapEmbedUrl} />}
      </section>
    </>
  )
}
