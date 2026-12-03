import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { StatTiles } from '@/shared/ui/layout'
import { ACTIVITY_METRICS, formatPercent, periodChange } from '../model/dashboard-model'

const DIRECTIONS = {
  up: { Icon: ArrowUpIcon, className: 'text-success' },
  down: { Icon: ArrowDownIcon, className: 'text-danger' },
  flat: { Icon: MinusIcon, className: 'text-fg-muted' },
}

function Change({ comparison, days }) {
  const change = periodChange(comparison)
  if (change === null) return `Mới trong kỳ, ${days} ngày trước chưa có`
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat'
  const { Icon, className } = DIRECTIONS[direction]
  return (
    <>
      <strong className={cx('inline-flex items-center gap-0.5 font-semibold', className)}>
        <Icon aria-hidden className="size-3.5" />
        {direction === 'flat' ? 'Không đổi' : formatPercent(Math.abs(change))}
      </strong>
      {` so với ${days} ngày trước (${formatNumber(comparison.previous ?? 0)})`}
    </>
  )
}

/** Số mới trong kỳ của bốn chỉ số hoạt động, kèm mức tăng giảm so với kỳ liền trước. */
export default function KpiStrip({ kpis, days }) {
  return (
    <StatTiles
      ariaLabel={`Chỉ số ${days} ngày qua`}
      items={ACTIVITY_METRICS.map((metric) => ({
        key: metric.key,
        label: metric.label,
        count: formatNumber(kpis[metric.key]?.current ?? 0),
        hint: <Change comparison={kpis[metric.key] || {}} days={days} />,
      }))}
    />
  )
}
