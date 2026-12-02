import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import BrandLoader from '@/shared/ui/BrandLoader'
import './feedback.css'

/**
 * Trạng thái chờ có linh vật ProCV chạy (cùng ảnh động màn tải trang chủ). `delay` ms đầu hiện
 * `fallback` (thường là skeleton giữ bố cục) để lần tải nhanh không chớp linh vật; chờ lâu hơn
 * thì linh vật thay vào để người dùng biết đang tải. `fill` chiếm chỗ cao cho cả vùng trang.
 */
export default function LoadingState({ label = m.ui_loading_wait(), delay = 0, fallback = null, size = 96, fill = false, className }) {
  const [shown, setShown] = useState(delay <= 0)
  useEffect(() => {
    if (delay <= 0) return undefined
    const timer = setTimeout(() => setShown(true), delay)
    return () => clearTimeout(timer)
  }, [delay])

  if (!shown) return fallback
  return (
    <div role="status" aria-live="polite" className={cx('ds-loading', fill && 'ds-loading--fill', className)}>
      <BrandLoader size={size} />
      <p className="ds-loading__label">{label}</p>
    </div>
  )
}
