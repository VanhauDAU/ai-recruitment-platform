import { ArrowDownIcon, ArrowUpIcon, BriefcaseIcon, Building2Icon, EyeIcon, MinusIcon, SendIcon, TargetIcon, UserPlusIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { conversion, formatPercent, periodChange } from '../model/dashboard-model'
import Sparkline from './Sparkline'

const TILES = [
  { key: 'applications', label: m.admin_dash_kpi_applications(), Icon: SendIcon },
  { key: 'views', label: m.admin_dash_kpi_views(), Icon: EyeIcon },
  { key: 'conversion', label: m.admin_dash_kpi_conversion(), Icon: TargetIcon },
  { key: 'jobs', label: m.admin_dash_kpi_jobs(), Icon: BriefcaseIcon },
  { key: 'candidates', label: m.admin_dash_kpi_candidates(), Icon: UserPlusIcon },
  { key: 'employers', label: m.admin_dash_kpi_employers(), Icon: Building2Icon },
]

const DIRECTIONS = {
  up: { Icon: ArrowUpIcon, tone: 'adash-change--up' },
  down: { Icon: ArrowDownIcon, tone: 'adash-change--down' },
  flat: { Icon: MinusIcon, tone: 'adash-change--flat' },
}

function Change({ comparison, days }) {
  const change = periodChange(comparison)
  if (change === null) return <span className="adash-kpi__base">{m.admin_dash_change_new({ days })}</span>
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : 'flat'
  const { Icon, tone } = DIRECTIONS[direction]
  return (
    <>
      <span className={cx('adash-change', tone)}>
        <Icon aria-hidden />
        {direction === 'flat' ? m.admin_dash_change_flat() : formatPercent(Math.abs(change))}
      </span>
      <span className="adash-kpi__base">{m.admin_dash_change_base({ days })}</span>
    </>
  )
}

/** Sáu chỉ số chính của kỳ: số mới, mức tăng giảm so với kỳ trước và xu hướng theo ngày. */
export default function KpiStrip({ kpis, activity, days }) {
  const rate = conversion(kpis, activity)
  const tiles = TILES.map((tile) => (tile.key === 'conversion'
    ? { ...tile, value: formatNumber(rate.current, { style: 'percent', maximumFractionDigits: 1 }), comparison: rate, series: rate.series }
    : { ...tile, value: formatNumber(kpis[tile.key]?.current ?? 0), comparison: kpis[tile.key] || {}, series: activity.map((row) => row[tile.key] ?? 0) }))
  return (
    <ul className="adash-kpis" aria-label={m.admin_dash_kpis_label({ days })}>
      {tiles.map(({ key, label, Icon, value, comparison, series }) => (
        <li key={key} className="adash-kpi">
          <span className="adash-kpi__label">
            <Icon aria-hidden />
            {label}
          </span>
          <span className="adash-kpi__value">{value}</span>
          <span className="adash-kpi__meta">
            <Change comparison={comparison} days={days} />
          </span>
          <Sparkline values={series} />
        </li>
      ))}
    </ul>
  )
}
