import { BellIcon, CircleAlertIcon, CircleCheckIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { buildQueues } from '@/entities/dashboard/admin-dashboard'
import { adminPath } from '@/shared/config/portals'
import { formatElapsed } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { CountBadge, IconButton, Popover, TextLink } from '@/shared/ui/core'
import './admin-shell.css'

/** Chuông trên thanh trên: cùng các hàng chờ xếp theo độ gấp như bảng điều khiển, một lần bấm. */
export default function AdminQueueBell({ summary }) {
  const [open, setOpen] = useState(false)
  const now = summary ? new Date(summary.generated_at).getTime() : 0
  const queue = useMemo(() => buildQueues(summary?.queues, now), [summary?.queues, now])
  const label = queue.total
    ? `${formatNumber(queue.total)} mục cần xử lý${queue.overdue ? `, ${formatNumber(queue.overdue)} quá hạn` : ''}`
    : 'Không có mục cần xử lý'

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={340}
      flush
      trigger={(
        <IconButton label={label} className="admin-bell__trigger">
          <BellIcon aria-hidden />
          <CountBadge count={queue.total} muted={!queue.overdue} className="admin-bell__count" aria-hidden />
        </IconButton>
      )}
    >
      <div className="admin-bell__head">
        <strong>Cần xử lý</strong>
        <span>{label}</span>
      </div>
      {queue.pending.length ? (
        <ul className="admin-bell__list">
          {queue.pending.map((item) => (
            <li key={item.key}>
              <Link to={item.to} className="admin-bell__item" data-tone={item.tone} onClick={() => setOpen(false)}>
                <span className="admin-bell__item-main">
                  <span className="admin-bell__item-label">{item.label}</span>
                  <span className="admin-bell__item-meta">
                    {item.overdue > 0
                      ? <><CircleAlertIcon aria-hidden /> {formatNumber(item.overdue)} quá hạn</>
                      : item.oldest_at && `Chờ lâu nhất ${formatElapsed(item.oldest_at, now)}`}
                  </span>
                </span>
                <strong>{formatNumber(item.count)}</strong>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="admin-bell__empty">
          <CircleCheckIcon aria-hidden /> Đã xử lý hết các hàng chờ.
        </p>
      )}
      <div className="admin-bell__foot">
        <TextLink to={adminPath('/tong-quan')} onClick={() => setOpen(false)}>Mở bảng điều khiển</TextLink>
      </div>
    </Popover>
  )
}
