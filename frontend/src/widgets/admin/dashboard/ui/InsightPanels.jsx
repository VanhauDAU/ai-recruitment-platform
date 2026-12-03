import { NetworkIcon, UserIcon, UsersIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { Progress } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { DASHBOARD_LINKS, formatPercent, ratio } from '../model/dashboard-model'
import { Fact, Facts } from './Facts'

const FUNNEL_STAGES = [
  { key: 'submitted', label: 'Nộp hồ sơ' },
  { key: 'viewed', label: 'NTD đã xem' },
  { key: 'shortlisted', label: 'Phù hợp' },
  { key: 'interviewed', label: 'Phỏng vấn' },
  { key: 'accepted', label: 'Trúng tuyển' },
]

const JOB_STATES = [
  { key: 'active', label: 'Đang tuyển', color: 'bg-success' },
  { key: 'hidden', label: 'Bị ẩn', color: 'bg-danger' },
  { key: 'expired', label: 'Hết hạn', color: 'bg-warning' },
  { key: 'closed', label: 'Ngừng tuyển', color: 'bg-fg-subtle' },
  { key: 'draft', label: 'Nháp', color: 'bg-line-strong' },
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
  const base = funnel.submitted
  return (
    <Panel title="Phễu ứng tuyển" description={`Hồ sơ nộp trong ${days} ngày và giai đoạn xa nhất đã đến`}>
      {base === 0 ? (
        <p className={EMPTY_NOTE}>Chưa có hồ sơ nào được nộp trong kỳ này.</p>
      ) : (
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {FUNNEL_STAGES.map((stage, index) => {
            const share = ratio(funnel[stage.key], base)
            return (
              <li key={stage.key} className="grid grid-cols-[5.5rem_minmax(0,1fr)_4.5rem] items-center gap-2.5 text-[13px] sm:grid-cols-[6.5rem_minmax(0,1fr)_5rem]">
                <span>{stage.label}</span>
                <Progress value={Math.max(share * 100, 2)} tone="info" label={stage.label} />
                <span className="flex justify-end gap-1.5 whitespace-nowrap text-fg-muted tabular-nums">
                  <strong className="text-fg">{formatNumber(funnel[stage.key])}</strong>
                  {index > 0 && <span>{formatPercent(share)}</span>}
                </span>
              </li>
            )
          })}
        </ol>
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
  const total = JOB_STATES.reduce((sum, state) => sum + Number(jobs.states[state.key] || 0), 0)
  return (
    <Panel title="Tình trạng tin tuyển dụng" description={`${formatNumber(total)} tin trên nền tảng`}>
      <div
        className="flex h-3 gap-0.5 overflow-hidden rounded bg-subtle"
        role="img"
        aria-label={JOB_STATES.map((state) => `${state.label} ${jobs.states[state.key]}`).join(', ')}
      >
        {JOB_STATES.map((state) => jobs.states[state.key] > 0 && (
          <span key={state.key} className={cx('min-w-[3px]', state.color)} style={{ flexGrow: jobs.states[state.key] }} />
        ))}
      </div>
      <ul className="m-0 mt-2.5 flex list-none flex-wrap gap-x-3.5 gap-y-1.5 p-0 text-xs text-fg-muted">
        {JOB_STATES.map((state) => (
          <li key={state.key} className="inline-flex items-center gap-1.5">
            <span className={cx('size-2 rounded-sm', state.color)} aria-hidden />
            {state.label} <strong className="text-fg">{formatNumber(jobs.states[state.key])}</strong>
          </li>
        ))}
      </ul>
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

export function TopCategories({ categories, days }) {
  const max = Math.max(1, ...categories.map((item) => item.active_jobs))
  return (
    <Panel title="Ngành nghề nhiều tin nhất" description={`Tin đang tuyển và hồ sơ nhận được trong ${days} ngày`}>
      {categories.length === 0 ? (
        <p className={EMPTY_NOTE}>Chưa có tin đang tuyển nào được gắn ngành nghề.</p>
      ) : (
        <ol className="m-0 grid list-none gap-2.5 p-0">
          {categories.map((item) => (
            <li key={item.public_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 text-[13px]">
              <span className="truncate">{item.name}</span>
              <span className="flex gap-1.5 whitespace-nowrap text-fg-muted tabular-nums">
                <span><strong className="text-fg">{formatNumber(item.active_jobs)}</strong> tin</span>
                <span className="text-fg-faint">{formatNumber(item.applications)} hồ sơ</span>
              </span>
              <Progress className="col-span-2" value={(item.active_jobs / max) * 100} tone="info" label={item.name} />
            </li>
          ))}
        </ol>
      )}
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
