import { BrandLogo } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import './admin-shell.css'

/** Logo trên sidebar quản trị; `compact` cho rail thu gọn và thanh trên mobile. */
export default function AdminBrand({ compact = false }) {
  const home = adminPath('/tong-quan')
  if (compact) return <BrandLogo variant="icon" to={home} imageClassName="h-8 w-8 rounded-lg" />
  return (
    <span className="admin-brand">
      <BrandLogo dark to={home} imageClassName="h-7 max-w-[128px]" textClassName="text-sm" />
      <span className="admin-brand__product">{m.admin_shell_product()}</span>
    </span>
  )
}
