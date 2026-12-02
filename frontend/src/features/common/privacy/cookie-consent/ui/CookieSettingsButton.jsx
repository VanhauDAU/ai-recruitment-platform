import { useConsent } from '@/entities/system/consent'
import { m } from '@/shared/config/i18n'

/** Liên kết mở lại cài đặt cookie ở chân trang; kiểu chữ do footer quyết định. */
export default function CookieSettingsButton({ className = 'text-xs text-fg-muted hover:text-brand-strong' }) {
  const { isEnabled, openSettings } = useConsent()
  if (!isEnabled) return null
  return (
    <button type="button" onClick={openSettings} className={`cursor-pointer font-semibold hover:underline ${className}`}>
      {m.account_cookie_settings()}
    </button>
  )
}
