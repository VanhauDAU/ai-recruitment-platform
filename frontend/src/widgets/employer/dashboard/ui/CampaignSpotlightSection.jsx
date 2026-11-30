import {
  ArrowRightOutlined,
  CalendarOutlined,
  PlusOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { Link } from 'react-router'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import dayjs from '@/shared/lib/dayjs'
import '@/shared/ui/workspace-list/workspace-list.css'
import CampaignJobRow from './CampaignJobRow'

const numberFormatter = new Intl.NumberFormat(getIntlLocale())
const formatCount = (value) => numberFormatter.format(Number(value) || 0)
const formatShortDate = (value) => (value ? dayjs(value).format('DD/MM/YYYY') : '')

function formatCampaignPeriod(campaign) {
  const start = formatShortDate(campaign.start_date) || m.employer_workspace_dash_campaign_on_launch()
  if (campaign.is_continuous) {
    return m.employer_workspace_dash_campaign_period_continuous({ start })
  }
  const end = formatShortDate(campaign.target_date) || m.employer_workspace_dash_campaign_no_end()
  return m.employer_workspace_dash_campaign_period_range({ start, end })
}

function CampaignSummaryColumn({ campaign, canAccessCandidateData }) {
  const detailPath = employerAppPath(`/chien-dich/${campaign.public_id}`)
  const cvPath = canAccessCandidateData
    ? employerAppPath(`/ho-so-ung-tuyen?campaign=${encodeURIComponent(campaign.public_id)}`)
    : `${detailPath}?active_tab=apply_cv`
  const headcount = Number(campaign.headcount) || 0
  const accepted = Number(campaign.accepted_count) || 0
  const progress = headcount > 0 ? Math.min(100, Math.round((accepted / headcount) * 100)) : 0

  return (
    <div className="dash-campaign-summary">
      <div className="min-w-0">
        <span className="ws-pill ws-tone-emerald">{m.employer_workspace_dash_campaign_status_active()}</span>
        <Link
          to={detailPath}
          className="mt-2.5 block line-clamp-2 break-words text-[15px] font-bold leading-snug !text-slate-900 transition hover:!text-[var(--brand-primary-hover)]"
        >
          {campaign.name}
        </Link>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-500">
          <CalendarOutlined className="shrink-0 text-slate-400" aria-hidden="true" />
          <span className="min-w-0 break-words">{formatCampaignPeriod(campaign)}</span>
        </p>

        <div className="dash-campaign-summary__stats mt-3.5">
          <div className="rounded-xl border border-slate-200/70 bg-white px-2.5 py-2">
            <span className="block text-[11px] text-slate-400">{m.employer_workspace_dash_campaign_jobs_label()}</span>
            <strong className="mt-0.5 block text-sm font-bold tabular-nums text-slate-900">{formatCount(campaign.job_count)}</strong>
            <span className="block text-[10px] text-slate-500">{m.employer_workspace_dash_campaign_active_jobs_sub({ count: formatCount(campaign.active_job_count) })}</span>
          </div>
          <div className="rounded-xl border border-slate-200/70 bg-white px-2.5 py-2">
            <span className="block text-[11px] text-slate-400">{m.employer_workspace_dash_campaign_candidates_label()}</span>
            <strong className="mt-0.5 block text-sm font-bold tabular-nums text-slate-900">{formatCount(campaign.candidate_count)}</strong>
            <span className="block text-[10px] text-slate-500">{m.employer_workspace_dash_campaign_applications_sub({ count: formatCount(campaign.application_count) })}</span>
          </div>
          <div className="rounded-xl border border-slate-200/70 bg-white px-2.5 py-2">
            <span className="block text-[11px] text-slate-400">{m.employer_workspace_dash_campaign_new_cv_label()}</span>
            <strong className={`mt-0.5 block text-sm font-bold tabular-nums ${campaign.unviewed_count > 0 ? 'employer-dash-text' : 'text-slate-900'}`}>
              {formatCount(campaign.unviewed_count)}
            </strong>
          </div>
          <div className="rounded-xl border border-slate-200/70 bg-white px-2.5 py-2">
            <span className="block text-[11px] text-slate-400">{m.employer_workspace_dash_campaign_hired_label()}</span>
            <strong className="mt-0.5 block text-sm font-bold tabular-nums text-slate-900">
              {headcount > 0
                ? m.employer_workspace_dash_campaign_hired_target({ accepted: formatCount(accepted), target: formatCount(headcount) })
                : formatCount(accepted)}
            </strong>
            {headcount > 0 && (
              <span aria-hidden="true" className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-slate-600" style={{ width: `${progress}%` }} />
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Link
          to={cvPath}
          className="inline-flex h-8 flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 !bg-white px-2.5 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-100 hover:!text-slate-900"
        >
          {m.employer_workspace_dash_campaign_manage_cv()}
        </Link>
        <Link
          to={detailPath}
          className="inline-flex h-8 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 !bg-white px-2.5 text-xs font-semibold !text-slate-600 transition hover:border-slate-300 hover:!bg-slate-100 hover:!text-slate-900"
        >
          {m.employer_workspace_dash_campaign_detail()}
        </Link>
      </div>
    </div>
  )
}

export default function CampaignSpotlightSection({
  campaigns = [],
  totalActive = 0,
  canAccessCandidateData = false,
  jobWorkspaceReady = false,
}) {
  return (
    <section
      className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_12px_35px_-26px_rgba(15,23,42,.45)] sm:p-6"
      aria-labelledby="dashboard-campaigns-title"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
            <ThunderboltOutlined />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="dashboard-campaigns-title" className="text-base font-black text-slate-900 sm:text-lg">
                {m.employer_workspace_dash_campaigns_title()}
              </h2>
              {totalActive > 0 && (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold tabular-nums text-slate-700">
                  {formatCount(totalActive)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {m.employer_workspace_dash_campaigns_description()}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {jobWorkspaceReady && (
            <Link
              to={employerAppPath('/chien-dich/tao-moi')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 !bg-white px-3 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-50 hover:!text-slate-900"
            >
              <PlusOutlined /> {m.employer_workspace_dash_campaigns_create()}
            </Link>
          )}
          <Link
            to={employerAppPath('/chien-dich')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-bold !text-slate-600 transition employer-dash-hover-text"
          >
            {m.employer_workspace_dash_view_all()} <ArrowRightOutlined />
          </Link>
        </div>
      </div>

      {campaigns.length === 0 ? (
        <div className="dash-empty-box">
          <ThunderboltOutlined className="text-2xl text-slate-300" />
          <strong className="text-sm text-slate-700">{m.employer_workspace_dash_campaigns_empty()}</strong>
          <p className="max-w-sm text-xs text-slate-500">{m.employer_workspace_dash_campaigns_empty_hint()}</p>
          {jobWorkspaceReady && (
            <Link
              to={employerAppPath('/chien-dich/tao-moi')}
              className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-xl border employer-dash-button px-3.5 text-xs font-bold transition"
            >
              <PlusOutlined /> {m.employer_workspace_dash_campaigns_create()}
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {campaigns.map((campaign) => {
            const jobs = campaign.jobs || []
            const detailPath = employerAppPath(`/chien-dich/${campaign.public_id}`)
            return (
              <article
                key={campaign.public_id}
                data-testid={`dashboard-campaign-${campaign.public_id}`}
                className="dash-campaign-card min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
              >
                <div className="dash-campaign-card__grid">
                  <CampaignSummaryColumn
                    campaign={campaign}
                    canAccessCandidateData={canAccessCandidateData}
                  />

                  <div className="flex min-w-0 flex-col justify-between">
                  {jobs.length === 0 ? (
                    <div className="flex min-h-36 flex-col items-center justify-center gap-2 p-6 text-center">
                      <p className="text-xs font-medium text-slate-500">
                        {campaign.job_count > 0
                          ? m.employer_workspace_dash_campaign_no_active_jobs()
                          : m.employer_workspace_dash_campaign_no_jobs()}
                      </p>
                      <Link
                        to={employerAppPath(`/tin-tuyen-dung/tao-moi?campaign=${encodeURIComponent(campaign.public_id)}`)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 !bg-white px-3 text-xs font-semibold !text-slate-700 transition hover:border-slate-300 hover:!bg-slate-50"
                      >
                        <PlusOutlined /> {m.employer_workspace_dash_new_job()}
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {jobs.map((job) => (
                        <CampaignJobRow
                          key={job.public_id}
                          job={job}
                          canAccessCandidateData={canAccessCandidateData}
                        />
                      ))}
                    </div>
                  )}

                  {campaign.job_count > jobs.length && (
                    <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 sm:px-5">
                      <Link
                        to={`${detailPath}?active_tab=job`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold !text-slate-600 transition employer-dash-hover-text"
                      >
                        {m.employer_workspace_dash_campaign_all_jobs({ count: formatCount(campaign.job_count) })}
                        <ArrowRightOutlined className="text-[10px]" />
                      </Link>
                    </div>
                  )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
