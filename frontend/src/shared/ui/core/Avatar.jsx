import { useState } from 'react'
import { Avatar as BaseAvatar } from '@base-ui/react/avatar'
import { initials } from '@/shared/lib/format'
import { cx } from '@/shared/lib/cx'
import { mascotAvatar } from './mascot-avatar'
import './display.css'

const SIZES = { xs: 24, sm: 28, md: 32, lg: 40, xl: 56 }
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Người chưa có ảnh: dùng mascot 3D theo seed (mặc định là tên) thay cho chữ cái đầu.
// motion: 'hover' chỉ chuyển động khi rê chuột, 'loop' luôn chuyển động, 'none' đứng yên.
export default function Avatar({ src, name = '', seed, icon, size = 'md', variant = 'person', fallback = 'mascot', motion = 'hover', className, alt = '' }) {
  const [hovered, setHovered] = useState(false)
  const pixels = SIZES[size] ?? size
  const mascot = !src && variant === 'person' && fallback === 'mascot' ? mascotAvatar(seed || name) : null
  const playing = mascot && (motion === 'loop' || (motion === 'hover' && hovered)) && !reducedMotion()
  const hover = mascot && motion === 'hover'
  return (
    <BaseAvatar.Root
      className={cx('ds-avatar', icon && !name && !mascot && 'ds-avatar--icon', mascot && 'ds-avatar--mascot', mascot && pixels <= 32 && 'ds-avatar--mascot-head', variant === 'logo' && 'ds-avatar--square ds-avatar--logo', variant === 'square' && 'ds-avatar--square', className)}
      style={{ '--ds-avatar': `${pixels}px` }}
      onPointerEnter={hover ? () => setHovered(true) : undefined}
      onPointerLeave={hover ? () => setHovered(false) : undefined}
    >
      {(src || mascot) && <BaseAvatar.Image src={src || mascot.poster} alt={alt} className="ds-avatar__image" />}
      {playing && (
        <video className="ds-avatar__image ds-avatar__video" src={mascot.video} poster={mascot.poster} autoPlay muted loop playsInline disablePictureInPicture aria-hidden="true" />
      )}
      <BaseAvatar.Fallback delay={mascot ? 600 : undefined} aria-hidden={Boolean(alt) || undefined}>{name ? initials(name) : icon}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  )
}
