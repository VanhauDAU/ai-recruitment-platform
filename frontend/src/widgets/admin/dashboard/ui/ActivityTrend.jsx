import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Segmented, Skeleton } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { ACTIVITY_METRICS, formatDayShort } from '../model/dashboard-model'

const TrendChart = lazy(() => import('./TrendChart'))
const METRIC_OPTIONS = ACTIVITY_METRICS.map((item) => ({ label: item.label, value: item.key }))

function DailyTable({ activity }) {
  return (
    <details className="mt-3 border-t border-line pt-2 text-[13px]">
      <summary className="w-fit cursor-pointer text-fg-muted">Xem số liệu theo ngày</summary>
      <div className="mt-2 max-h-64 overflow-auto">
        <table className="w-full min-w-[26rem] border-collapse text-right tabular-nums">
          <thead className="sticky top-0 bg-surface text-fg-muted">
            <tr>
              <th scope="col" className="px-2 py-1.5 text-left font-semibold">Ngày</th>
              {ACTIVITY_METRICS.map((item) => <th key={item.key} scope="col" className="px-2 py-1.5 font-semibold">{item.label}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {[...activity].reverse().map((row) => (
              <tr key={row.date}>
                <th scope="row" className="px-2 py-1.5 text-left font-normal">{formatDayShort(row.date)}</th>
                {ACTIVITY_METRICS.map((item) => <td key={item.key} className="px-2 py-1.5">{formatNumber(row[item.key] ?? 0)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/** Xu hướng theo ngày của một chỉ số chọn được, kèm bảng số liệu cho người không xem được biểu đồ. */
export default function ActivityTrend({ activity, previous = [], days }) {
  const [metricKey, setMetricKey] = useState(ACTIVITY_METRICS[0].key)
  const metric = ACTIVITY_METRICS.find((item) => item.key === metricKey)
  const rows = activity.map((item, index) => ({
    date: item.date,
    current: Number(item[metricKey] || 0),
    previousDate: previous[index]?.date,
    previous: Number(previous[index]?.[metricKey] || 0),
  }))
  const values = rows.map((row) => row.current)
  const total = values.reduce((sum, value) => sum + value, 0)
  const previousTotal = rows.reduce((sum, row) => sum + row.previous, 0)
  const peak = activity[values.indexOf(Math.max(...values))]

  return (
    <Panel
      title="Xu hướng hoạt động"
      description={`${formatNumber(total)} ${metric.unit} trong ${days} ngày, trung bình ${formatNumber(Math.round((total / (days || 1)) * 10) / 10)}/ngày`}
    >
      {/* Đặt trong thân Panel (bề ngang xác định) để dải chỉ số cuộn ngang trên điện thoại thay vì tràn. */}
      <Segmented size="sm" className="mb-3" value={metricKey} onChange={setMetricKey} options={METRIC_OPTIONS} aria-label="Chọn chỉ số" />
      <ul className="adash-legend" aria-label={m.admin_dash_legend()}>
        <li><span className="adash-swatch" />{m.admin_dash_legend_current({ days })} <strong>{formatNumber(total)}</strong></li>
        <li><span className="adash-swatch adash-swatch--dashed" />{m.admin_dash_legend_previous({ days })} <strong>{formatNumber(previousTotal)}</strong></li>
      </ul>
      <div
        className="h-60 w-full"
        role="img"
        aria-label={`Biểu đồ ${metric.label.toLowerCase()} theo ngày, tổng ${total}, kỳ trước ${previousTotal}${total ? `, cao nhất ngày ${formatDayShort(peak.date)}` : ''}`}
      >
        <Suspense fallback={<Skeleton height="100%" />}>
          <TrendChart rows={rows} metric={metric} />
        </Suspense>
      </div>
      <DailyTable activity={activity} />
    </Panel>
  )
}
