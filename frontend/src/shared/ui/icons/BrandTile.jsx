import { cx } from '@/shared/lib/cx'
import BrandIcon from './BrandIcon'
import { brandColor } from './brands'

/** Ô vuông chứa logo thương hiệu tô màu trên nền nhạt cùng tông; ``children`` thay logo khi không có ``brand``. */
export default function BrandTile({ brand, className, children }) {
  const color = brand && brandColor(brand)
  return (
    <span
      className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl text-xl text-fg', !color && 'bg-subtle', className)}
      style={color ? { color, backgroundColor: `color-mix(in oklab, ${color} 10%, transparent)` } : undefined}
    >
      {brand ? <BrandIcon brand={brand} /> : children}
    </span>
  )
}
