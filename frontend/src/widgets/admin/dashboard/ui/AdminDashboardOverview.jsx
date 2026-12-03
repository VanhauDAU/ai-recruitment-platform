import { buildQueues } from '@/entities/dashboard/admin-dashboard'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { QueryState, Skeleton } from '@/shared/ui/core'
import ActionQueue from './ActionQueue'
import ActivityTrend from './ActivityTrend'
import { ApplicationHeatmap, Engagement, TopCompanies } from './BehaviourPanels'
import { AiHealth, ApplicationFunnel, JobHealth, PlatformTotals, TrustSafety } from './InsightPanels'
import KpiStrip from './KpiStrip'
import { JobComposition, LocationDemand, SalaryDistribution, TopCategories } from './MarketPanels'
import './admin-dashboard.css'

function DashboardSkeleton() {
  return (
    <div className="adash" role="status" aria-label="Đang tải bảng điều khiển…">
      <div className="adash-kpis">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} height={118} radius={12} />)}
      </div>
      <div className="adash-row adash-row--main">
        <Skeleton height={280} radius={12} />
        <Skeleton height={280} radius={12} />
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="adash-section" aria-label={title}>
      <p className="adash-section__title" aria-hidden>{title}</p>
      {children}
    </section>
  )
}

/**
 * Thân trang tổng quan theo thứ tự ưu tiên: chỉ số kỳ, việc cần xử lý, tăng trưởng và chuyển
 * đổi, thị trường việc làm, hành vi người dùng, rồi vận hành. Đổi kỳ thì giữ số cũ (mờ đi) tới
 * khi có số mới.
 */
export default function AdminDashboardOverview({ query }) {
  return (
    <QueryState query={query} skeleton={<DashboardSkeleton />} errorTitle="Không tải được số liệu bảng điều khiển.">
      {(data) => {
        const days = data.period.days
        const now = new Date(data.generated_at).getTime()
        return (
          <div className={cx('adash transition-opacity motion-reduce:transition-none', query.isPlaceholderData && 'opacity-60')}>
            <KpiStrip kpis={data.kpis} activity={data.activity} days={days} />
            <div className="adash-row adash-row--side">
              <ActionQueue queue={buildQueues(data.queues, now)} now={now} />
              <PlatformTotals totals={data.totals} />
            </div>
            <Section title={m.admin_dash_section_growth()}>
              <div className="adash-row adash-row--main">
                <ActivityTrend activity={data.activity} previous={data.activity_previous} days={days} />
                <ApplicationFunnel applications={data.applications} days={days} />
              </div>
            </Section>
            <Section title={m.admin_dash_section_market()}>
              <div className="adash-row adash-row--thirds">
                <LocationDemand locations={data.market.locations} days={days} />
                <SalaryDistribution bands={data.market.salary_bands} />
                <JobComposition market={data.market} />
              </div>
              <div className="adash-row adash-row--halves">
                <TopCategories categories={data.top_categories} days={days} />
                <TopCompanies companies={data.top_companies} days={days} />
              </div>
            </Section>
            <Section title={m.admin_dash_section_behaviour()}>
              <div className="adash-row adash-row--main">
                <ApplicationHeatmap cells={data.application_hours} days={days} />
                <Engagement engagement={data.engagement} totals={data.totals} days={days} />
              </div>
            </Section>
            <Section title={m.admin_dash_section_operations()}>
              <div className="adash-row adash-row--thirds">
                <JobHealth jobs={data.jobs} />
                <TrustSafety trust={data.trust} content={data.content} days={days} />
                <AiHealth ai={data.ai} days={days} />
              </div>
            </Section>
          </div>
        )
      }}
    </QueryState>
  )
}
