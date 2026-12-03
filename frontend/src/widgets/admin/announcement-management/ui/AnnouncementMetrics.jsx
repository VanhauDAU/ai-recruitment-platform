import { useQuery } from '@tanstack/react-query'
import { ChartNoAxesColumnIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  announcementKeys,
  getAdminAnnouncementMetrics,
} from '@/entities/content/announcement'
import { formatNumber } from '@/shared/lib/format'
import { VN_TIME_ZONE } from '@/shared/lib/date-time'
import { Alert, EmptyState, Pagination, QueryState, Segmented } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { StatTiles } from '@/shared/ui/layout'
import { SURFACE_LABELS } from '../model/announcement-options'

const DAILY_PAGE_SIZE = 14
const RANGES = [
  { label: '7 ngày', value: 7 },
  { label: '30 ngày', value: 30 },
  { label: '90 ngày', value: 90 },
]

function reportingDate(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000)
  const parts = new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: VN_TIME_ZONE,
    year: 'numeric',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

const count = (value) => formatNumber(value, { fallback: '0' })
const percent = (value) => `${formatNumber(value, { fallback: '0', maximumFractionDigits: 2 })}%`

// Số liệu ngày là báo cáo trọn khoảng do server tổng hợp (không phân trang server), giữ thứ tự server trả.
const DAILY_COLUMNS = [
  { key: 'date', title: 'Ngày', card: 'title' },
  { key: 'surface', title: 'Surface', render: (row) => SURFACE_LABELS[row.surface] || row.surface },
  { key: 'impressions', title: 'Hiển thị', align: 'right', render: (row) => count(row.impressions) },
  { key: 'clicks', title: 'Click', align: 'right', render: (row) => count(row.clicks) },
  { key: 'ctr', title: 'CTR', align: 'right', render: (row) => percent(row.ctr) },
  { key: 'dismisses', title: 'Dismiss', align: 'right', render: (row) => count(row.dismisses) },
]

function MetricsReport({ report }) {
  const [page, setPage] = useState(1)
  const rows = report.daily.slice((page - 1) * DAILY_PAGE_SIZE, page * DAILY_PAGE_SIZE)
  return (
    <>
      <Alert tone="info" title={report.consent_notice} />
      <StatTiles
        items={[
          { key: 'impressions', label: 'Lượt hiển thị', count: count(report.summary.impressions) },
          { key: 'clicks', label: 'Lượt click', count: count(report.summary.clicks) },
          { key: 'ctr', label: 'CTR', count: percent(report.summary.ctr) },
          { key: 'dismiss_rate', label: 'Tỷ lệ dismiss', count: percent(report.summary.dismiss_rate) },
        ]}
      />
      {report.daily.length ? (
        <div className="overflow-hidden rounded-xl border border-line">
          <DataTable columns={DAILY_COLUMNS} rows={rows} rowKey={(row) => `${row.date}:${row.surface}`} />
          {report.daily.length > DAILY_PAGE_SIZE && (
            <div className="border-t border-line px-4 py-3">
              <Pagination page={page} pageSize={DAILY_PAGE_SIZE} total={report.daily.length} onChange={setPage} />
            </div>
          )}
        </div>
      ) : (
        <EmptyState compact icon={<ChartNoAxesColumnIcon />} title="Chưa có event đủ consent trong khoảng này" />
      )}
    </>
  )
}

export default function AnnouncementMetrics({ publicId }) {
  const [days, setDays] = useState(30)
  const params = useMemo(() => ({
    date_from: reportingDate(-(days - 1)),
    date_to: reportingDate(),
  }), [days])
  const query = useQuery({
    queryKey: announcementKeys.adminMetrics(publicId, params),
    queryFn: ({ signal }) => getAdminAnnouncementMetrics(publicId, params, { signal }),
    enabled: Boolean(publicId),
  })

  return (
    <section className="grid gap-3" aria-label="Hiệu quả thông báo">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-fg">Hiệu quả theo múi giờ Việt Nam</p>
          <p className="text-xs text-fg-muted">Aggregate từ toàn bộ revision, không suy ra từ trang danh sách.</p>
        </div>
        <Segmented aria-label="Khoảng báo cáo" size="sm" options={RANGES} value={days} onChange={setDays} />
      </div>
      <QueryState query={query} errorTitle="Không thể tải số liệu thông báo">
        {(report) => <MetricsReport key={days} report={report} />}
      </QueryState>
    </section>
  )
}
