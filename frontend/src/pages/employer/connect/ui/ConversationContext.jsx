import { CalendarIcon, FileUserIcon } from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/core'

function Pair({ label, children }) {
  return (
    <div className="pc-pair">
      <dt className="pc-pair__label">{label}</dt>
      <dd className="pc-pair__value">{children}</dd>
    </div>
  )
}

/**
 * Right column of the employer inbox: the job, the application and the interview shortcut.
 * `onOpenApplication` opens the application drawer over the chat, so the recruiter stays here.
 */
export default function ConversationContext({ conversation, onSchedule, onOpenApplication }) {
  if (!conversation) return null
  const { application, job = {}, counterpart = {} } = conversation
  return (
    <div className="pc-context">
      <dl className="pc-pairs">
        <Pair label={m.connect_context_candidate()}>{counterpart.name}</Pair>
        <Pair label={m.connect_context_job()}>
          <Link to={employerAppPath(`/tin-tuyen-dung/${job.public_id}`)} target="_blank" className="pc-pair__link">{job.title}</Link>
        </Pair>
        {job.salary_text && <Pair label={m.connect_context_salary()}>{job.salary_text}</Pair>}
        {job.location_text && <Pair label={m.connect_context_location()}>{job.location_text}</Pair>}
        {job.stopped && <Pair label={m.connect_context_job_state()}>{m.connect_card_job_stopped()}</Pair>}
        <Pair label={m.connect_context_application()}>
          {application ? application.status_label : m.connect_context_no_application()}
        </Pair>
        <Pair label={m.connect_context_started_label()}>
          <span className="pc-tabular">{formatDateTime(conversation.created_at)}</span>
        </Pair>
      </dl>
      {application && (
        <Button block icon={<FileUserIcon aria-hidden />} onClick={() => onOpenApplication(application)}>
          {m.connect_context_open_application()}
        </Button>
      )}
      <Button block icon={<CalendarIcon aria-hidden />} disabled={!application || !conversation.can_send} onClick={onSchedule}>
        {m.connect_attach_interview()}
      </Button>
    </div>
  )
}
