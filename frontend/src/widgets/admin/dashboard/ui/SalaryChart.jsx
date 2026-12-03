import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { formatPercent } from '../model/dashboard-model'

const AXIS_TICK = { fill: 'var(--ds-fg-subtle)', fontSize: 11 }

function SalaryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="adash-tooltip">
      <p className="adash-tooltip__muted">{item.full}</p>
      <p><strong>{formatNumber(item.count)}</strong> {m.admin_dash_unit_jobs()} · {formatPercent(item.share)}</p>
    </div>
  )
}

/** Cột số tin theo khoảng lương công khai; tin thỏa thuận ghi riêng dưới biểu đồ. */
export default function SalaryChart({ bands }) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 360, height: 200 }}>
      <BarChart data={bands} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="18%">
        <CartesianGrid vertical={false} stroke="var(--ds-line)" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} interval={0} tick={AXIS_TICK} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={40} tick={AXIS_TICK} />
        <Tooltip content={<SalaryTooltip />} cursor={{ fill: 'var(--ds-subtle)' }} />
        <Bar dataKey="count" fill="var(--ds-info)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}
