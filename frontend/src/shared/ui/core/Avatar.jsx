import { Avatar as BaseAvatar } from '@base-ui/react/avatar'
import { initials } from '@/shared/lib/format'
import { cx } from '@/shared/lib/cx'
import './display.css'

const SIZES = { xs: 24, sm: 28, md: 32, lg: 40, xl: 56 }

/**
 * Ảnh đại diện có chữ cái thay thế khi không có/không tải được ảnh. `variant="logo"` cho
 * logo công ty (vuông, nền trắng, ảnh contain).
 */
export default function Avatar({ src, name = '', size = 'md', variant = 'person', className, alt = '' }) {
  const pixels = SIZES[size] ?? size
  return (
    <BaseAvatar.Root
      className={cx('ds-avatar', variant === 'logo' && 'ds-avatar--square ds-avatar--logo', variant === 'square' && 'ds-avatar--square', className)}
      style={{ '--ds-avatar': `${pixels}px` }}
    >
      {src && <BaseAvatar.Image src={src} alt={alt} className="ds-avatar__image" />}
      <BaseAvatar.Fallback aria-hidden={Boolean(alt) || undefined}>{initials(name)}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  )
}
