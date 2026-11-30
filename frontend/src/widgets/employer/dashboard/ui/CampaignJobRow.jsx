import {
  CalendarOutlined,
  ClockCircleOutlined,
  EyeOutlined,
  RightOutlined,
} from '@ant-design/icons'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { RECRUITER_APPLICATION_STATUS_LABELS } from '@/entities/application/application'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import dayjs from '@/shared/lib/dayjs'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'

const CV_STATUS_ORDER = ['submitted', 'viewed', 'shortlisted', 'interviewed', 'accepted', 'rejected']

const numberFormatter = new Intl.NumberFormat(getIntlLocale())
const formatCount = (value) => numberFormatter.format(Number(value) || 0)
const formatShortDate = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '')

function deadlineHint(job) {
  if (job.status === 'draft' || job.status === 'closed' || job.is_expired) return null
  const closesOn = job.closes_on || job.deadline
  if (!closesOn) return null
  const daysLeft = dayjs(closesOn).startOf('day').diff(dayjs().startOf('day'), 'day')
  if (daysLeft < 0 || daysLeft > 7) return null
  if (daysLeft === 0) {
    return { label: m.employer_workspace_dash_job_deadline_today(), className: 'text-red-600' }
  }
  return {
    label: m.employer_workspace_dash_job_deadline_days({ days: daysLeft }),
    className: daysLeft <= 3 ? 'text-amber-700' : 'text-slate-500',
  }
}

function jobCvTarget(jobPublicId, canAccessCandidateData, statusKey = '') {
  if (!canAccessCandidateData) {
    return employerAppPath(`/tin-tuyen-dung/${jobPublicId}?active_tab=apply_cv`)
  }
  const params = new URLSearchParams({ job: jobPublicId })
  if (statusKey) params.set('status', statusKey)
  return employerAppPath(`/ho-so-ung-tuyen?${params}`)
}

export default function CampaignJobRow({ job, canAccessCandidateData }) {
  const closesOn = job.closes_on || job.deadline
  const deadlineText = closesOn ? formatShortDate(closesOn) : m.employer_workspace_dash_job_no_deadline()
  const hint = deadlineHint(job)
  const summary = job.application_summary || { total: 0, by_status: {} }
  const byStatus = summary.by_status || {}
  const jobPath = employerAppPath(`/tin-tuyen-dung/${job.public_id}`)
  const manageCvPath = jobCvTarget(job.public_id, canAccessCandidateData)

  return (
    <div data-testid={`dashboard-campaign-job-${job.public_id}`} className="flex min-w-0 flex-col gap-3 p-3.5 sm:flex-row sm:items-stretch sm:gap-4 sm:px-5 sm:py-4">
      <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:w-24 sm:flex-col">
        <Link
          to={manageCvPath}
          className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-center transition hover:border-[var(--brand-primary)] hover:bg-[var(--brand-primary-soft)] sm:flex-1"
        >
          <strong className="text-base font-extrabold leading-tight tabular-nums employer-dash-text">
            {formatCount(summary.total)}
          </strong>
          <span className="mt-0.5 text-[11px] font-semibold employer-dash-text">
            {m.employer_workspace_dash_job_total_cv()}
          </span>
        </Link>

        <Link
          to={jobPath}
          className="inline-flex items-center justify-center rounded-xl border border-[var(--brand-primary)] !bg-white px-2.5 py-2 text-center text-xs font-semibold leading-tight employer-dash-text transition hover:!bg-[var(--brand-primary-soft)]"
        >
          {m.employer_workspace_dash_job_posting_btn()}
        </Link>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={jobPath}
                className="min-w-0 break-words text-[15px] font-bold employer-dash-text transition hover:underline"
              >
                {job.title || m.employer_workspace_dash_job_untitled()}
              </Link>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CalendarOutlined className="text-slate-400" aria-hidden="true" />
                {m.employer_workspace_dash_job_created({ date: formatShortDate(job.created_at) })}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ClockCircleOutlined className="text-slate-400" aria-hidden="true" />
                <span>
                  {m.employer_workspace_dash_job_deadline({ date: deadlineText })}
                  {hint && <span className={`ml-1 font-medium ${hint.className}`}>· {hint.label}</span>}
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <EyeOutlined className="text-slate-400" aria-hidden="true" />
                {formatCount(job.view_count)} {m.employer_workspace_dash_views_unit({ count: job.view_count })}
              </span>
              {job.code && <CodeBadge code={job.code} />}
            </div>
          </div>

          <Link
            to={manageCvPath}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 !bg-white px-3 text-xs font-semibold !text-slate-700 transition hover:border-[var(--brand-primary)] hover:!text-[var(--brand-primary-hover)]"
          >
            {m.employer_workspace_dash_campaign_manage_cv()}
          </Link>
        </div>

        <div className="dash-cv-pipeline-wrap mt-3 border-t border-slate-100 pt-3">
          <div className="dash-cv-pipeline">
            {CV_STATUS_ORDER.map((statusKey, index) => {
              const count = Number(byStatus[statusKey]) || 0
              const label = RECRUITER_APPLICATION_STATUS_LABELS[statusKey] || statusKey
              const stepContent = (
                <>
                  <strong className={`text-sm font-bold tabular-nums ${count > 0 ? 'text-slate-900' : 'text-slate-700'}`}>
                    {formatCount(count)}
                  </strong>
                  <span className="mt-0.5 text-[11px] font-medium text-slate-500">{label}</span>
                </>
              )
              return (
                <Fragment key={statusKey}>
                  {index > 0 && (
                    <RightOutlined aria-hidden="true" className="dash-cv-pipeline__arrow" />
                  )}
                  {canAccessCandidateData ? (
                    <Link
                      to={jobCvTarget(job.public_id, true, statusKey)}
                      className="dash-cv-pipeline__step dash-cv-pipeline__step--link"
                    >
                      {stepContent}
                    </Link>
                  ) : (
                    <div className="dash-cv-pipeline__step">
                      {stepContent}
                    </div>
                  )}
                </Fragment>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
