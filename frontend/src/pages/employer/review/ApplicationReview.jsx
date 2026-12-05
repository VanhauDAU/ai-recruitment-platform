import { useQuery } from '@tanstack/react-query'
import { ClipboardCheckIcon, LinkIcon, LockIcon } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router'
import { applicationKeys, getPublicApplicationReview, getPublicApplicationReviewCvFile, reviewLinkExpiry } from '@/entities/application/application'
import { ExtractedProfile } from '@/entities/application/job-fit'
import { CvDocumentPreview, UploadedCvPages } from '@/entities/cv/cv'
import {
  EDUCATION_LEVEL_LABELS,
  EMPLOYMENT_TYPE_LABELS,
  EXPERIENCE_YEARS_LABELS,
  POSITION_LEVEL_LABELS,
  WORK_TYPE_LABELS,
  formatSalary,
  getSalaryDisplayNote,
} from '@/entities/job/job'
import { ReviewScorecardForm } from '@/features/employer/candidate/submit-application-review'
import { ApplicationMatchView } from '@/features/employer/candidate/view-application-match'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Badge, Button, EmptyState, LinkButton, Segmented, SkeletonText, Tabs } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import RichContent from '@/shared/ui/rich-text/RichContent'
import { useCvZoom } from '@/widgets/employer/application-workspace'
import '@/shared/ui/theme/workspace-utilities.css'

const MATCH_SHOWN = new Set(['ready', 'pending', 'failed'])

function Frame({ children }) {
  return <main className="min-h-dvh bg-canvas px-4 py-5 text-fg sm:px-6"><div className="mx-auto flex max-w-6xl flex-col gap-4">{children}</div></main>
}

function ProfileTab({ data, token }) {
  const [view, setView] = useState('cv')
  const { containerRef, zoom } = useCvZoom(Boolean(data.cv?.template_renderer_key), token)
  const hasCv = data.has_source_file || Boolean(data.cv?.template_renderer_key)
  const showProfile = Boolean(data.profile) && (view === 'profile' || !hasCv)

  return (
    <section aria-label={m.employer_job_review_cv_aria()} className="min-w-0 overflow-hidden rounded-xl border border-line bg-subtle">
      {hasCv && data.profile && (
        <div className="flex justify-end border-b border-line bg-surface px-3 py-2">
          <Segmented
            size="sm"
            aria-label={m.employer_workspace_app_mode_aria()}
            value={view}
            onChange={setView}
            options={[
              { value: 'cv', label: m.employer_workspace_app_mode_cv() },
              { value: 'profile', label: m.employer_workspace_app_mode_profile() },
            ]}
          />
        </div>
      )}
      {showProfile ? (
        <div className="m-3 rounded-lg bg-surface p-5"><ExtractedProfile profile={data.profile} /></div>
      ) : data.has_source_file ? (
        <UploadedCvPages
          source={{ queryKey: applicationKeys.publicReviewCvFile(token), load: () => getPublicApplicationReviewCvFile(token) }}
          title={data.submitted_cv_title || data.candidate_name}
          style={{ height: 'clamp(480px, calc(100dvh - 240px), 1100px)' }}
        />
      ) : data.cv?.template_renderer_key ? (
        <div ref={containerRef} className="flex w-full justify-center p-3">
          <div className="h-fit overflow-hidden rounded-sm bg-white shadow-overlay" style={{ zoom }}>
            <CvDocumentPreview
              document={{
                schema_version: data.cv.schema_version,
                content_json: data.cv.content_json,
                layout_json: data.cv.layout_json,
                style_json: data.cv.style_json,
              }}
              rendererKey={data.cv.template_renderer_key}
              assets={data.cv.assets}
              editorChrome={false}
            />
          </div>
        </div>
      ) : <EmptyState title={m.employer_job_review_no_preview()} />}
    </section>
  )
}

function JobTab({ job }) {
  const salaryNote = getSalaryDisplayNote(job)
  const facts = [
    [m.employer_job_review_job_salary(), [formatSalary(job), salaryNote].filter(Boolean).join(' · ')],
    [m.employer_job_review_job_location(), job.locations.join('; ')],
    [m.employer_job_review_job_experience(), EXPERIENCE_YEARS_LABELS[job.experience_years]],
    [m.job_field_level(), POSITION_LEVEL_LABELS[job.position_level]],
    [m.job_field_work_type(), job.work_types.map((value) => WORK_TYPE_LABELS[value] || value).join(', ')],
    [m.job_field_employment_type(), EMPLOYMENT_TYPE_LABELS[job.employment_type]],
    [m.job_field_education(), EDUCATION_LEVEL_LABELS[job.education_level]],
    [m.job_field_vacancies(), job.number_of_vacancies ? m.job_vacancies_count({ count: job.number_of_vacancies }) : null],
    [m.employer_job_review_job_deadline(), job.deadline ? formatDate(job.deadline) : null],
  ].filter(([, value]) => value)
  const sections = [
    [m.job_section_description(), job.description],
    [m.job_section_requirements(), job.requirements],
    [m.job_section_benefits(), job.benefits],
  ].filter(([, html]) => html?.trim())

  return (
    <div className="flex flex-col gap-4">
      <Panel title={job.title} description={job.code}>
        <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-fg-subtle">{label}</dt>
              <dd className="m-0 mt-0.5 text-sm font-medium [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      {sections.length ? sections.map(([title, html]) => (
        <Panel key={title} title={title}><RichContent html={html} className="!text-fg-muted" /></Panel>
      )) : <EmptyState title={m.employer_job_review_job_empty()} />}
    </div>
  )
}

const MODE_LABELS = { onsite: m.interview_mode_onsite, online: m.interview_mode_online, phone: m.interview_mode_phone }

/** Giờ, hình thức, nơi gặp hoặc link họp của vòng: người chấm cùng phỏng vấn cần biết đến đâu. */
function RoundPlace({ interview }) {
  const awaiting = !interview.accepted && !interview.started
  return (
    <div className="mt-1 flex flex-col gap-1 text-sm">
      <p className="m-0 flex flex-wrap items-center gap-2 font-medium">
        {m.interview_public_round({ round: interview.round_name || m.interview_title(), time: formatDateTime(interview.starts_at) })}
        {awaiting && <Badge tone="warning">{m.interview_public_awaiting()}</Badge>}
      </p>
      <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-fg-muted">
        {MODE_LABELS[interview.mode]?.()}
        {interview.location && <span>· {interview.location}</span>}
        {interview.meeting_url && (
          <LinkButton size="sm" variant="link" href={interview.meeting_url}>{m.interview_join()}</LinkButton>
        )}
      </p>
    </div>
  )
}

export default function ApplicationReview() {
  const { token } = useParams()
  const [tab, setTab] = useState('profile')
  const query = useQuery({
    queryKey: applicationKeys.publicReview(token),
    queryFn: () => getPublicApplicationReview(token),
    retry: false,
    refetchOnWindowFocus: false,
  })
  const data = query.data

  if (query.isPending) return <Frame><SkeletonText lines={12} /></Frame>
  if (query.isError) {
    const gone = query.error?.response?.status === 404
    return (
      <Frame>
        <EmptyState
          className="mt-10"
          icon={<LinkIcon />}
          title={gone ? m.employer_job_review_invalid_title() : m.employer_job_review_load_failed()}
          description={gone ? m.employer_job_review_invalid_subtitle() : getApiErrorMessage(query.error)}
          action={!gone && (
            <Button loading={query.isFetching} onClick={() => query.refetch()}>{m.common_retry()}</Button>
          )}
        />
      </Frame>
    )
  }

  const expiry = reviewLinkExpiry(data.expires_at)
  const tabs = [
    { value: 'profile', label: m.employer_job_review_tab_profile(), content: <ProfileTab data={data} token={token} /> },
    MATCH_SHOWN.has(data.match?.status) && {
      value: 'ai',
      label: m.employer_job_review_tab_ai(),
      content: <ApplicationMatchView match={data.match} jobTitle={data.job_title} resetKey={token} />,
    },
    data.job && { value: 'job', label: m.employer_job_review_tab_job(), content: <JobTab job={data.job} /> },
  ].filter(Boolean)

  return (
    <Frame>
      <header className="rounded-xl border border-line bg-surface p-5">
        <p className="m-0 text-xs font-semibold text-brand-strong">{m.employer_job_review_invite({ company: data.company_name })}</p>
        <h1 className="m-0 mt-1 text-xl font-semibold">{data.candidate_name} — {data.job_title}</h1>
        {data.interview && <RoundPlace interview={data.interview} />}
        <p className="m-0 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-subtle">
          {m.employer_job_review_sent_to({ name: data.reviewer_name, date: formatDateTime(data.expires_at) })}
          {expiry && <Badge tone={expiry.soon ? 'warning' : 'neutral'}>{expiry.text}</Badge>}
        </p>
        {data.message && <p className="m-0 mt-3 rounded-lg bg-subtle p-3 text-sm text-fg-muted">“{data.message}”</p>}
        <p className="m-0 mt-3 flex items-center gap-1.5 text-xs text-fg-subtle">
          <LockIcon aria-hidden className="size-3.5" /> {m.employer_job_review_private({ company: data.company_name })}
        </p>
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-12">
        <Tabs
          className="min-w-0 lg:col-span-8"
          ariaLabel={m.employer_job_review_tabs_aria()}
          value={tab}
          onChange={setTab}
          items={tabs}
          panelClassName="pt-3"
        />
        <Panel
          as="aside"
          className="lg:sticky lg:top-4 lg:col-span-4"
          title={(
            <span className="inline-flex items-center gap-2">
              <ClipboardCheckIcon aria-hidden className="size-4 text-brand-strong" /> {m.employer_job_review_scorecard()}
            </span>
          )}
        >
          {data.interview && !data.interview.can_review ? (
            <p className="m-0 rounded-lg bg-subtle p-3 text-sm text-fg-muted">
              {data.interview.accepted && !data.interview.started ? m.interview_public_before() : m.interview_public_closed()}
            </p>
          ) : <ReviewScorecardForm token={token} review={data.review} />}
        </Panel>
      </div>
    </Frame>
  )
}
