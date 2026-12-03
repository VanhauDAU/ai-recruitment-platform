import { buildQueues } from '@/entities/dashboard/admin-dashboard'
import { cx } from '@/shared/lib/cx'
import { QueryState, Skeleton } from '@/shared/ui/core'
import { ACTIVITY_METRICS } from '../model/dashboard-model'
import ActionQueue from './ActionQueue'
import ActivityTrend from './ActivityTrend'
import { AiHealth, ApplicationFunnel, JobHealth, PlatformTotals, TopCategories, TrustSafety } from './InsightPanels'
import KpiStrip from './KpiStrip'

function DashboardSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Đang tải bảng điều khiển…">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {ACTIVITY_METRICS.map((metric) => <Skeleton key={metric.key} height={84} radius={12} />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <Skeleton height={280} radius={12} />
        <Skeleton height={280} radius={12} />
      </div>
    </div>
  )
}

/**
 * Thân trang tổng quan theo thứ tự ưu tiên: chỉ số kỳ, hàng chờ cần xử lý, xu hướng, rồi các
 * khối sức khỏe nền tảng. Đổi kỳ thì giữ số cũ (mờ đi) tới khi có số mới.
 */
export default function AdminDashboardOverview({ query }) {
  return (
    <QueryState query={query} skeleton={<DashboardSkeleton />} errorTitle="Không tải được số liệu bảng điều khiển.">
      {(data) => {
        const days = data.period.days
        const now = new Date(data.generated_at).getTime()
        return (
          <div className={cx('grid gap-4 transition-opacity motion-reduce:transition-none', query.isPlaceholderData && 'opacity-60')}>
            <KpiStrip kpis={data.kpis} days={days} />
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
              <ActionQueue queue={buildQueues(data.queues, now)} now={now} />
              <PlatformTotals totals={data.totals} />
            </div>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <ActivityTrend activity={data.activity} days={days} />
              <ApplicationFunnel applications={data.applications} days={days} />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <JobHealth jobs={data.jobs} />
              <TrustSafety trust={data.trust} content={data.content} days={days} />
              <TopCategories categories={data.top_categories} days={days} />
              <AiHealth ai={data.ai} days={days} />
            </div>
          </div>
        )
      }}
    </QueryState>
  )
}
