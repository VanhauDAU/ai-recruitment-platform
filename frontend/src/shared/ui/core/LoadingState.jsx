import { useEffect, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import BrandLoader from '@/shared/ui/BrandLoader'
import './feedback.css'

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
