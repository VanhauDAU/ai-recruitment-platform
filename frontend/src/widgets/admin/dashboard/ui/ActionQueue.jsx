import { ChevronRightIcon, CircleAlertIcon, CircleCheckIcon, ClockIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import { formatElapsed } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Progress } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

// `tone` do buildQueues tính theo phần thời hạn xử lý đã dùng.
const TONES = {
  critical: { border: 'border-l-danger', age: 'font-medium text-danger', bar: 'danger' },
  warning: { border: 'border-l-warning', age: 'text-fg-muted', bar: 'warning' },
  normal: { border: 'border-l-transparent', age: 'text-fg-muted', bar: 'neutral' },
}

function QueueRow({ item, now }) {
  const tone = TONES[item.tone]
  const used = Math.round(Math.min(item.slaUsed, 1) * 100)
  const AgeIcon = item.overdue > 0 ? CircleAlertIcon : ClockIcon
  return (
    <li>
      <Link
        to={item.to}
        className={cx(
          'grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-1.5 border-l-[3px] py-3 pr-3 pl-[13px] text-fg hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:grid-cols-[minmax(0,1fr)_11rem_3rem_auto] sm:pr-4',
          tone.border,
        )}
      >
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{item.label}</span>
          <span className="block truncate text-xs text-fg-subtle">{item.hint}</span>
        </span>
        <span className="col-span-3 row-start-2 grid gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <span className={cx('inline-flex items-center gap-1 text-xs', tone.age)}>
            <AgeIcon aria-hidden className="size-3.5 shrink-0" />
            {item.overdue > 0
              ? `${formatNumber(item.overdue)} quá hạn`
              : item.oldest_at ? `Chờ lâu nhất ${formatElapsed(item.oldest_at, now)}` : 'Vừa gửi'}
          </span>
          <Progress value={Math.max(used, 4)} tone={tone.bar} label={`Đã dùng ${used}% thời hạn xử lý ${item.sla_hours} giờ`} />
        </span>
        <span className="text-right text-xl font-semibold tabular-nums" aria-label={`${item.count} mục`}>
          {formatNumber(item.count)}
        </span>
        <ChevronRightIcon aria-hidden className="size-4 text-fg-faint" />
      </Link>
    </li>
  )
}

/** Hàng chờ cần admin xử lý, việc gấp nhất (quá hạn, sát hạn) xếp trên cùng. */
export default function ActionQueue({ queue, now }) {
  const { pending, cleared, total, overdue } = queue
  return (
    <Panel
      flush
      title="Cần xử lý"
      description={total > 0
        ? `${formatNumber(total)} mục đang chờ, việc gấp nhất xếp trên cùng`
        : 'Không có hồ sơ, báo cáo hay nội dung nào đang chờ duyệt'}
      actions={overdue > 0 && (
        <Badge tone="danger" icon={<CircleAlertIcon aria-hidden />}>{formatNumber(overdue)} quá hạn</Badge>
      )}
    >
      {pending.length > 0 ? (
        <ul className="m-0 list-none divide-y divide-line p-0">
          {pending.map((item) => <QueueRow key={item.key} item={item} now={now} />)}
        </ul>
      ) : (
        <p className="m-0 flex items-center gap-2 px-4 py-6 text-sm text-fg-muted">
          <CircleCheckIcon aria-hidden className="size-5 shrink-0 text-success" />
          Đã xử lý hết. Hàng chờ mới sẽ hiện ở đây ngay khi có hồ sơ hoặc báo cáo gửi đến.
        </p>
      )}
      {pending.length > 0 && cleared.length > 0 && (
        <p className="m-0 flex items-start gap-2 border-t border-line px-4 py-3 text-[13px] text-fg-muted">
          <CircleCheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
          <span>Đã xử lý hết: {cleared.map((item) => item.label).join(', ')}</span>
        </p>
      )}
    </Panel>
  )
}
