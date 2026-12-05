import { m } from '@/shared/config/i18n'

const STATUS_META = {
  active: { label: m.employer_job_status_active, tone: 'success' },
  hidden: { label: m.employer_job_status_hidden, tone: 'danger' },
  draft: { label: m.employer_job_status_draft, tone: 'neutral' },
  expired: { label: m.employer_job_status_expired, tone: 'warning' },
  closed: { label: m.employer_job_status_closed, tone: 'neutral' },
}

export function employerJobStatus(job) {
  const meta = STATUS_META[job?.effective_state]
  return meta
    ? { label: meta.label(), tone: meta.tone }
    : { label: job?.status || m.employer_job_status_unknown(), tone: 'neutral' }
}

export function isJobHeld(job) {
  return Boolean(job?.visibility_hold)
}

export function isJobEditableUnderHold(job) {
  return Boolean(job?.visibility_hold?.editable)
}

export function jobDisplayTitle(job) {
  if (job?.title) return job.title
  return job?.status === 'draft' ? m.employer_job_list_untitled_draft() : m.employer_job_list_untitled_job()
}
