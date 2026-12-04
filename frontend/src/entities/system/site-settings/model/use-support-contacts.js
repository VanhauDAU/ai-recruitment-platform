import { settingText, useSiteSettings } from './use-site-settings'

export function telHref(phone) {
  return `tel:${String(phone).replace(/[^+\d]/g, '')}`
}

export function useSupportContacts() {
  const { settings } = useSiteSettings()
  const hotline = settingText(settings.hotline)
  return {
    hotline,
    hotlineNorth: settingText(settings.employer_hotline_north, hotline),
    hotlineSouth: settingText(settings.employer_hotline_south),
    email: settingText(settings.support_email),
  }
}
