import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Panel } from '@/shared/ui/layout'

const axisDateFormatter = new Intl.DateTimeFormat(getIntlLocale(), { day: '2-digit', month: '2-digit' })
const fullDateFormatter = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit' })
const AXIS_TICK = { fill: 'var(--ds-fg-subtle)', fontSize: 12 }

const parseDate = (value) => new Date(`${value}T00:00:00`)

function TrendTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const item = payload[0].payload
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-overlay">
      <p className="text-fg-subtle first-letter:uppercase">{fullDateFormatter.format(parseDate(item.date))}</p>
      <p className="mt-0.5 text-fg">
        <strong className="font-semibold tabular-nums">{formatNumber(item.count)}</strong> {m.employer_workspace_dash_new_applications_unit({ count: item.count })}
      </p>
    </div>
  )
}

function Figure({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-fg-subtle">{label}</dt>
      <dd className="m-0 text-base font-semibold tabular-nums text-fg">{formatNumber(value)}</dd>
    </div>
  )
}

/** Số hồ sơ mới mỗi ngày trong 7 ngày gần nhất. */
export default function ApplicationTrendPanel({ activity = [] }) {
  const data = activity.map((item) => ({ ...item, count: Number(item.count || 0) }))
  const total = data.reduce((sum, item) => sum + item.count, 0)
  const peak = Math.max(0, ...data.map((item) => item.count))
  const average = data.length ? Math.round((total / data.length) * 10) / 10 : 0

  return (
    <Panel title={m.employer_workspace_dash_activity_title()} description={m.employer_workspace_dash_activity_description()}>
      <dl className="m-0 grid grid-cols-3 gap-3">
        <Figure label={m.employer_workspace_dash_this_week()} value={total} />
        <Figure label={m.employer_workspace_dash_daily_average()} value={average} />
        <Figure label={m.employer_workspace_dash_daily_peak()} value={peak} />
      </dl>
      <div className="mt-3 h-60 w-full" role="img" aria-label={m.employer_workspace_dash_activity_chart({ count: total })}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 640, height: 240 }}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--ds-line)" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              tick={AXIS_TICK}
              tickFormatter={(value) => axisDateFormatter.format(parseDate(value))}
              dy={6}
            />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={AXIS_TICK} width={36} />
            <Tooltip content={<TrendTooltip />} cursor={{ stroke: 'var(--ds-line-strong)', strokeWidth: 1 }} />
            <Area
              type="monotone"
              dataKey="count"
              stroke="var(--ds-brand)"
              strokeWidth={2}
              fill="var(--ds-brand)"
              fillOpacity={0.08}
              dot={{ r: 3, fill: 'var(--ds-surface)', stroke: 'var(--ds-brand)', strokeWidth: 2 }}
              activeDot={{ r: 4, fill: 'var(--ds-brand)', stroke: 'var(--ds-surface)', strokeWidth: 2 }}
              animationDuration={600}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  )
}
