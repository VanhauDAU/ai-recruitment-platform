import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber } from '@/shared/lib/format'
import { formatDayLong, formatDayShort } from '../model/dashboard-model'

const SERIES = 'var(--ds-info)'
const AXIS_TICK = { fill: 'var(--ds-fg-subtle)', fontSize: 11 }

function TrendTooltip({ active, payload, metric }) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-fg shadow-overlay">
      <p className="m-0 text-xs text-fg-subtle">{formatDayLong(item.date)}</p>
      <p className="m-0"><strong>{formatNumber(item[metric.key])}</strong> {metric.unit}</p>
    </div>
  )
}

/** Biểu đồ vùng một chỉ số theo ngày; tách riêng để recharts tải lười sau khung trang. */
export default function TrendChart({ activity, metric }) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 720, height: 240 }}>
      <AreaChart data={activity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES} stopOpacity={0.18} />
            <stop offset="100%" stopColor={SERIES} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ds-line)" />
        <XAxis
          dataKey="date"
          axisLine={false}
          tickLine={false}
          minTickGap={24}
          tick={AXIS_TICK}
          tickFormatter={formatDayShort}
        />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={40} tick={AXIS_TICK} />
        <Tooltip content={<TrendTooltip metric={metric} />} cursor={{ stroke: 'var(--ds-line-strong)', strokeWidth: 1 }} />
        <Area
          type="monotone"
          dataKey={metric.key}
          stroke={SERIES}
          strokeWidth={2}
          fill="url(#adminTrendFill)"
          dot={false}
          activeDot={{ r: 5, fill: SERIES, stroke: 'var(--ds-surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
