import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { formatNumber } from '@/shared/lib/format'

const AXIS_TICK = { fontSize: 12, fill: 'var(--ds-fg-subtle)' }
const TOOLTIP_STYLE = {
  border: '1px solid var(--ds-line)',
  borderRadius: 8,
  background: 'var(--ds-surface)',
  color: 'var(--ds-fg)',
  boxShadow: 'var(--ds-shadow-overlay)',
  fontSize: 12,
}
const SERIES = [
  { key: 'forecast', label: () => m.employer_campaign_health_forecast(), color: 'var(--ds-brand)' },
  { key: 'accepted', label: () => m.employer_campaign_funnel_accepted(), color: 'var(--ds-progress)' },
  { key: 'headcount', label: () => m.employer_campaign_health_target(), color: 'var(--ds-fg-faint)', dashed: true },
]
const dayLabel = (date) => {
  const [, month, day] = String(date).split('-')
  return day && month ? `${day}/${month}` : date
}

/** Xu hướng dự báo theo ngày: dự báo, số trúng tuyển và chỉ tiêu (nét đứt). Có bản tóm tắt cho trình đọc màn hình. */
export default function HealthTrendChart({ history, headcount }) {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  if (history.length < 2) return <p className="text-[13px] text-fg-muted">{m.employer_campaign_health_chart_empty()}</p>
  const data = history.map((row) => ({ ...row, day: dayLabel(row.date) }))
  const latest = history.at(-1)
  return (
    <figure className="m-0">
      <div role="img" aria-label={m.employer_campaign_health_chart_aria({ days: history.length, headcount })}>
        <ResponsiveContainer width="100%" height={220} minWidth={0}>
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
            <CartesianGrid stroke="var(--ds-line)" vertical={false} />
            <XAxis dataKey="day" tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
            <Tooltip formatter={(value) => formatNumber(value, { maximumFractionDigits: 1 })} contentStyle={TOOLTIP_STYLE} cursor={{ stroke: 'var(--ds-line-strong)' }} />
            {SERIES.map((series) => (
              <Line
                key={series.key}
                dataKey={series.key}
                name={series.label()}
                stroke={series.color}
                strokeWidth={series.dashed ? 1.5 : 2}
                strokeDasharray={series.dashed ? '4 4' : undefined}
                dot={false}
                isAnimationActive={!reducedMotion}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-2 flex flex-wrap gap-4 text-xs text-fg-muted" aria-hidden>
        {SERIES.map((series) => (
          <li key={series.key} className="inline-flex items-center gap-1.5">
            <span className="w-4" style={{ borderTop: `2px ${series.dashed ? 'dashed' : 'solid'} ${series.color}` }} />
            {series.label()}
          </li>
        ))}
      </ul>
      <figcaption className="sr-only">
        {SERIES.map((series) => `${series.label()} ${formatNumber(latest[series.key], { maximumFractionDigits: 1 })}`).join(', ')}
      </figcaption>
    </figure>
  )
}
