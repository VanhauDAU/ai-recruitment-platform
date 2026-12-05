import { cx } from '@/shared/lib/cx'
import './layout.css'

export default function Toolbar({ start, end, className, children }) {
  return (
    <div className={cx('ds-toolbar', className)}>
      {start && <div className="ds-toolbar__grow">{start}</div>}
      {children}
      {end && <div className="ds-toolbar__end">{end}</div>}
    </div>
  )
}
