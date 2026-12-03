import { RotateCwIcon } from 'lucide-react'
import { ADMIN_DASHBOARD_PERIODS } from '@/entities/dashboard/admin-dashboard'
import { formatClockTime } from '@/shared/lib/date-time'
import { IconButton, Segmented } from '@/shared/ui/core'

const PERIOD_OPTIONS = ADMIN_DASHBOARD_PERIODS.map((days) => ({ label: `${days} ngày`, value: days }))

/** Kỳ thống kê, giờ chốt số liệu và nút làm mới, đặt ở `actions` của PageHeader. */
export default function AdminDashboardControls({ period, changePeriod, query }) {
  return (
    <>
      <Segmented value={period} onChange={changePeriod} options={PERIOD_OPTIONS} aria-label="Kỳ thống kê" />
      {query.data && (
        <span className="hidden text-xs text-fg-subtle sm:inline">Số liệu lúc {formatClockTime(query.data.generated_at)}</span>
      )}
      <IconButton label="Làm mới số liệu" variant="secondary" onClick={() => query.refetch()}>
        <RotateCwIcon aria-hidden className={query.isFetching ? 'ds-spin' : undefined} />
      </IconButton>
    </>
  )
}
