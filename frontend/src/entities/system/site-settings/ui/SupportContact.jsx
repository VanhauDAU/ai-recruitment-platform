import { PhoneIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { DEFAULT_SITE_SETTINGS } from '../model/site-settings-context'
import { telHref } from '../model/use-support-contacts'
import { settingText, useSiteSettings } from '../model/use-site-settings'

/**
 * Hotline hỗ trợ dạng liên kết `tel:`. Mặc định là `hotline` trong cấu hình; `phone` để hiện
 * số khác (hotline từng miền). `icon={false}` bỏ biểu tượng; `children` thay chữ hiển thị.
 * Màu chữ do nơi dùng đặt qua `className` (nền sáng/tối khác nhau).
 */
export default function SupportContact({ phone, icon = true, className, children }) {
  const { settings } = useSiteSettings()
  const value = phone ?? settingText(settings.hotline, DEFAULT_SITE_SETTINGS.hotline)
  if (!value) return null
  return (
    <a href={telHref(value)} className={cx('inline-flex items-center gap-1.5', className)}>
      {icon && <PhoneIcon aria-hidden />}
      {children ?? value}
    </a>
  )
}
