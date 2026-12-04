import { LoaderCircle } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import './button.css'

export default function Spinner({ size = 16, label = m.ui_loading(), className }) {
  return (
    <LoaderCircle
      role="status"
      aria-label={label}
      style={{ width: size, height: size }}
      className={cx('ds-spin', className)}
    />
  )
}
