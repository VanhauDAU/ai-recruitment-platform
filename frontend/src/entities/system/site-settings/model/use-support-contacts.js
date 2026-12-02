import { settingText, useSiteSettings } from './use-site-settings'

/** Chuỗi `tel:` từ số người dùng gõ: chỉ giữ chữ số và dấu +. */
export function telHref(phone) {
  return `tel:${String(phone).replace(/[^+\d]/g, '')}`
}

/**
 * Kênh hỗ trợ trong cấu hình: hotline chung, hotline NTD hai miền (miền Bắc mặc định về
 * hotline chung) và email. Giá trị trống là chuỗi rỗng để nơi dùng tự ẩn.
 */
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
