import { NetworkIcon, UserIcon, UsersIcon } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Skeleton } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { DASHBOARD_LINKS, formatPercent, ratio } from '../model/dashboard-model'
import { Fact, Facts } from './Facts'

const FunnelChart = lazy(() => import('@/shared/ui/funnel-chart/FunnelChart'))
const DonutChart = lazy(() => import('./DonutChart'))

const FUNNEL_STAGES = [
  { key: 'submitted', label: m.admin_dash_funnel_submitted, tone: 'neutral' },
  { key: 'viewed', label: m.admin_dash_funnel_viewed, tone: 'violet' },
  { key: 'shortlisted', label: m.admin_dash_funnel_shortlisted, tone: 'warning' },
  { key: 'interviewed', label: m.admin_dash_funnel_interviewed, tone: 'info' },
  { key: 'accepted', label: m.admin_dash_funnel_accepted, tone: 'success' },
]

const JOB_STATES = [
  { key: 'active', label: m.admin_dash_job_state_active, color: 'var(--ds-success)' },
  { key: 'expired', label: m.admin_dash_job_state_expired, color: 'var(--ds-warning)' },
  { key: 'closed', label: m.admin_dash_job_state_closed, color: 'var(--ds-fg-subtle)' },
  { key: 'hidden', label: m.admin_dash_job_state_hidden, color: 'var(--ds-danger)' },
  { key: 'draft', label: m.admin_dash_job_state_draft, color: 'var(--ds-line-strong)' },
]

const warnIf = (condition) => (condition ? 'warning' : undefined)
const EMPTY_NOTE = 'm-0 py-2 text-[13px] text-fg-muted'

export function PlatformTotals({ totals }) {
  const items = [
    { label: 'Ứng viên', value: totals.candidates, Icon: UserIcon, to: DASHBOARD_LINKS.candidates },
    { label: 'Nhà tuyển dụng', value: totals.employers, Icon: UsersIcon, to: DASHBOARD_LINKS.recruiters },
    { label: 'Công ty', value: totals.companies, Icon: NetworkIcon, to: DASHBOARD_LINKS.companies },
  ]
  return (
    <Panel title="Quy mô nền tảng">
      <Link
        to={DASHBOARD_LINKS.activeJobs}
        className="grid rounded-lg bg-brand-soft px-4 py-3 text-fg hover:ring-1 hover:ring-brand focus-visible:outline-2 focus-visible:outline-brand"
      >
        <span className="text-3xl leading-tight font-semibold tabular-nums">{formatNumber(totals.jobs_active)}</span>
        <span className="text-[13px] text-brand-strong">tin đang hiển thị cho ứng viên</span>
      </Link>
      <ul className="m-0 mt-2 list-none divide-y divide-line p-0">
        {items.map(({ Icon, ...item }) => (
          <li key={item.label}>
            <Link to={item.to} className="flex items-center gap-2.5 py-2.5 text-sm text-fg hover:text-brand-strong">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-subtle text-fg-muted" aria-hidden>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">{item.label}</span>
              <strong className="tabular-nums">{formatNumber(item.value)}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

export function ApplicationFunnel({ applications, days }) {
  const { funnel, avg_first_view_hours: avgHours, stale_unviewed: stale } = applications
  const stages = FUNNEL_STAGES.map(({ key, label, tone }) => ({ key, tone, label: label(), value: funnel[key] }))
  return (
    <Panel title={m.admin_dash_funnel_title()} description={m.admin_dash_funnel_desc({ days })}>
      {funnel.submitted === 0 ? (
        <p className={EMPTY_NOTE}>{m.admin_dash_funnel_empty()}</p>
      ) : (
        <>
          <Suspense fallback={<Skeleton height={300} radius={12} />}>
            <FunnelChart stages={stages} label={m.admin_dash_funnel_title()} />
          </Suspense>
          <p className="adash-footnote">
            {m.admin_dash_funnel_outcome({ rejected: formatNumber(funnel.rejected ?? 0), withdrawn: formatNumber(funnel.withdrawn ?? 0) })}
          </p>
        </>
      )}
      <Facts className="mt-3 border-t border-line">
        <Fact
          label="Thời gian NTD mở hồ sơ"
          value={avgHours === null ? 'Chưa có' : `${formatNumber(avgHours)} giờ`}
          note="Trung bình từ lúc nộp"
        />
        <Fact
          label="Chưa phản hồi quá 7 ngày"
          value={formatNumber(stale)}
          tone={warnIf(stale > 0)}
          note="Ứng viên có thể đang chờ phản hồi"
        />
      </Facts>
    </Panel>
  )
}

export function JobHealth({ jobs }) {
  const items = JOB_STATES.map(({ key, label, color }) => ({ key, color, label: label(), value: Number(jobs.states[key] || 0) }))
  const total = items.reduce((sum, item) => sum + item.value, 0)
  return (
    <Panel title={m.admin_dash_jobs_title()} description={m.admin_dash_jobs_desc({ count: formatNumber(total) })}>
      <div className="adash-donut">
        <div
          className="adash-donut__chart"
          role="img"
          aria-label={m.admin_dash_jobs_aria({ values: items.map((item) => `${item.label} ${formatNumber(item.value)}`).join(', ') })}
        >
          <Suspense fallback={<Skeleton height="100%" radius={999} />}>
            <DonutChart items={items} total={total} />
          </Suspense>
          <span className="adash-donut__center" aria-hidden>
            <strong>{formatNumber(total, total >= 100_000 ? { notation: 'compact', maximumFractionDigits: 1 } : {})}</strong>
            {m.admin_dash_unit_jobs()}
          </span>
        </div>
        <ul className="adash-donut__legend">
          {items.map((item) => (
            <li key={item.key}>
              <span className="adash-swatch adash-swatch--dot" style={{ background: item.color }} aria-hidden />
              <span className="adash-donut__label">{item.label}</span>
              <strong>{formatNumber(item.value)}</strong>
              <span className="adash-donut__share">{formatPercent(ratio(item.value, total))}</span>
            </li>
          ))}
        </ul>
      </div>
      <Facts className="mt-3 border-t border-line">
        <Fact label="Đang tuyển, chưa có hồ sơ" value={formatNumber(jobs.without_applications)} note={`${formatPercent(ratio(jobs.without_applications, jobs.states.active))} số tin đang tuyển`} />
        <Fact label="Hết hạn trong 7 ngày" value={formatNumber(jobs.expiring_soon)} />
        <Fact label="Đang tạm giữ" value={formatNumber(jobs.held)} to={DASHBOARD_LINKS.heldJobs} tone={warnIf(jobs.held > 0)} />
      </Facts>
    </Panel>
  )
}

export function TrustSafety({ trust, content, days }) {
  const reports = [trust.job_reports, trust.company_reports]
  const reportsNew = reports.reduce((sum, item) => sum + item.new, 0)
  const upheld = reports.reduce((sum, item) => sum + item.upheld, 0)
  const resolved = upheld + reports.reduce((sum, item) => sum + item.dismissed, 0)
  const restricted = trust.restricted_accounts
  return (
    <Panel title="An toàn và tuân thủ" description={`Báo cáo vi phạm và các hạn chế đang áp dụng, ${days} ngày qua`}>
      <Facts>
        <Fact
          label="Báo cáo mới"
          value={formatNumber(reportsNew)}
          note={`${formatNumber(trust.job_reports.new)} về tin, ${formatNumber(trust.company_reports.new)} về công ty`}
        />
        <Fact
          label="Tỷ lệ xác nhận vi phạm"
          value={resolved ? formatPercent(ratio(upheld, resolved)) : 'Chưa có'}
          note={`${formatNumber(upheld)}/${formatNumber(resolved)} báo cáo đã xử lý`}
        />
        <Fact label="Ứng viên bị hạn chế" value={formatNumber(restricted.candidates)} to={DASHBOARD_LINKS.restrictedCandidates} />
        <Fact label="NTD bị hạn chế" value={formatNumber(restricted.employers)} to={DASHBOARD_LINKS.restrictedRecruiters} />
        <Fact
          label="Giữ tuân thủ đang áp dụng"
          value={formatNumber(trust.compliance_holds_active)}
          note="Do xác thực hoặc DPA hết hiệu lực"
          tone={warnIf(trust.compliance_holds_active > 0)}
        />
        <Fact
          label="FAQ quá hạn rà soát"
          value={formatNumber(content.knowledge_review_overdue)}
          to={DASHBOARD_LINKS.knowledgeOverdue}
          tone={warnIf(content.knowledge_review_overdue > 0)}
        />
      </Facts>
    </Panel>
  )
}

export function AiHealth({ ai, days }) {
  const { match_analyses: match, generation } = ai
  const matchFinished = match.succeeded + match.failed
  const matchRate = ratio(match.succeeded, matchFinished)
  const generationFailureRate = ratio(generation.failures, generation.invocations)
  const cost = formatNumber(generation.cost_usd ?? 0, { style: 'currency', currency: 'USD' })
  const tokens = formatNumber(generation.total_tokens ?? 0, { notation: 'compact', maximumFractionDigits: 1 })
  return (
    <Panel title="Hệ thống AI" description={`Đối sánh CV với tin và sinh nội dung, ${days} ngày qua`}>
      <Facts>
        <Fact label="Lượt phân tích phù hợp" value={formatNumber(match.total)} />
        <Fact
          label="Phân tích thành công"
          value={matchFinished ? formatPercent(matchRate) : 'Chưa có'}
          note={match.failed ? `${formatNumber(match.failed)} lượt lỗi` : undefined}
          tone={warnIf(matchFinished && matchRate < 0.95)}
        />
        <Fact
          label="Lượt gọi mô hình sinh"
          value={formatNumber(generation.invocations)}
          note={generation.invocations ? `Lỗi ${formatPercent(generationFailureRate)}` : undefined}
          tone={generationFailureRate >= 0.05 ? 'critical' : undefined}
        />
        <Fact
          label="Thời gian phản hồi"
          value={generation.avg_latency_ms === null ? 'Chưa có' : `${formatNumber(Math.round(generation.avg_latency_ms / 100) / 10)} giây`}
          note={`${tokens} token, ${cost}`}
        />
      </Facts>
    </Panel>
  )
}
