import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatNumber } from '@/shared/lib/format'
import { formatDayLong, formatDayShort } from '../model/dashboard-model'

const SERIES = 'var(--ds-info)'
const PREVIOUS = 'var(--ds-fg-faint)'
const AXIS_TICK = { fill: 'var(--ds-fg-subtle)', fontSize: 11 }
const compact = (value) => formatNumber(value, { notation: 'compact', maximumFractionDigits: 1 })

function TrendTooltip({ active, payload, metric }) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="adash-tooltip">
      <p><span className="adash-swatch" style={{ background: SERIES }} />{formatDayLong(item.date)}: <strong>{formatNumber(item.current)}</strong> {metric.unit}</p>
      {item.previousDate && (
        <p className="adash-tooltip__muted">
          <span className="adash-swatch adash-swatch--dashed" />{formatDayLong(item.previousDate)}: {formatNumber(item.previous)}
        </p>
      )}
    </div>
  )
}

/** Chỉ số theo ngày của kỳ này (vùng) chồng lên kỳ trước (nét đứt); tải lười cùng recharts. */
export default function TrendChart({ rows, metric }) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 720, height: 240 }}>
      <ComposedChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="adminTrendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES} stopOpacity={0.18} />
            <stop offset="100%" stopColor={SERIES} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--ds-line)" />
        <XAxis dataKey="date" axisLine={false} tickLine={false} minTickGap={24} tick={AXIS_TICK} tickFormatter={formatDayShort} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={44} tick={AXIS_TICK} tickFormatter={compact} />
        <Tooltip content={<TrendTooltip metric={metric} />} cursor={{ stroke: 'var(--ds-line-strong)', strokeWidth: 1 }} />
        <Line type="monotone" dataKey="previous" stroke={PREVIOUS} strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
        <Area
          type="monotone"
          dataKey="current"
          stroke={SERIES}
          strokeWidth={2}
          fill="url(#adminTrendFill)"
          dot={false}
          activeDot={{ r: 5, fill: SERIES, stroke: 'var(--ds-surface)', strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
