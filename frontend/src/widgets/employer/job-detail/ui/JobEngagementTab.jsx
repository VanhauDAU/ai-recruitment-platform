import { LockIcon } from 'lucide-react'
import { formatApplyRate } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { formatNumber } from '@/shared/lib/format'
import { Progress } from '@/shared/ui/core'

// Lượt hiển thị chỉ có từ khi bắt đầu đo, nên phễu bắt đầu ở lượt xem khi tin chưa có số này.
export default function JobEngagementTab({ job, applicants }) {
  const steps = [
    job.impression_count > 0 && {
      key: 'impressions', label: m.employer_job_engagement_impressions(), hint: m.employer_job_engagement_impressions_hint(), value: job.impression_count, tone: 'info',
    },
    { key: 'views', label: m.employer_job_engagement_views(), hint: m.employer_job_engagement_views_hint(), value: job.view_count || 0, tone: 'success' },
    { key: 'applicants', label: m.employer_job_engagement_applicants(), hint: m.employer_job_engagement_applicants_hint(), value: applicants, tone: 'progress' },
  ].filter(Boolean)
  const top = Math.max(steps[0].value, 1)

  return (
    <div className="flex flex-col gap-4">
      <ol className={cx('m-0 grid list-none gap-3 p-0', steps.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {steps.map((step, index) => {
          const rate = index ? formatApplyRate(step.value, steps[index - 1].value) : null
          return (
            <li key={step.key} data-testid={`job-funnel-${step.key}`} className="flex flex-col gap-2 rounded-xl border border-line p-4">
              <span className="flex items-center justify-between gap-2 text-sm font-medium text-fg-muted">
                {step.label}
                {rate && <span className="text-xs font-semibold text-success">{m.employer_job_engagement_conversion({ rate })}</span>}
              </span>
              <strong className="text-2xl font-semibold tabular-nums">{formatNumber(step.value)}</strong>
              <Progress value={(step.value / top) * 100} tone={step.tone} label={step.label} />
              <span className="text-xs text-fg-subtle">{step.hint}</span>
            </li>
          )
        })}
      </ol>
      <p className="m-0 flex items-start gap-2 text-xs text-fg-muted">
        <LockIcon aria-hidden className="mt-0.5 shrink-0" />
        {m.employer_job_engagement_privacy()}
      </p>
    </div>
  )
}
