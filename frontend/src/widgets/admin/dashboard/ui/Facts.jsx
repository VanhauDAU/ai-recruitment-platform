import { ChevronRightIcon, CircleAlertIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'

const VALUE_TONES = { warning: 'text-warning', critical: 'text-danger' }

/** Lưới cặp nhãn/số gọn trong một Panel; `className` để thêm đường kẻ ngăn với khối phía trên. */
export function Facts({ className, children }) {
  return <div className={cx('grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-x-4', className)}>{children}</div>
}

/** Một số liệu; có `to` thì cả ô là liên kết tới danh sách đã lọc sẵn. */
export function Fact({ label, value, to, tone, note }) {
  const body = (
    <>
      <span className="text-xs text-fg-subtle">{label}</span>
      <span className={cx('flex items-center gap-1.5 text-lg font-semibold tabular-nums', VALUE_TONES[tone])}>
        {tone === 'critical' && <CircleAlertIcon aria-hidden className="size-4" />}
        {value}
      </span>
      {note && <span className="text-xs text-fg-faint">{note}</span>}
    </>
  )
  const className = 'relative grid content-start gap-0.5 border-b border-line py-2.5 pr-5'
  if (!to) return <div className={className}>{body}</div>
  return (
    <Link to={to} className={cx(className, 'text-fg hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand')}>
      {body}
      <ChevronRightIcon aria-hidden className="absolute top-1/2 right-0 size-3.5 -translate-y-1/2 text-fg-faint" />
    </Link>
  )
}
