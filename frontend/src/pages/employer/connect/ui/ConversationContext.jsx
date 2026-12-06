import { CalendarIcon, FileUserIcon } from 'lucide-react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDayMonthYear } from '@/shared/lib/date-time'
import { Badge, Button } from '@/shared/ui/core'

export default function ConversationContext({ conversation, onSchedule, onOpenApplication }) {
  if (!conversation) return null
  const { application, job = {}, counterpart = {} } = conversation
  const meta = [job.salary_text, job.location_text, formatDayMonthYear(conversation.created_at)].filter(Boolean)
  return (
    <div className="pc-ctx-card">
      <div className="pc-ctx-card__head">
        <strong className="pc-ctx-card__name">{counterpart.name}</strong>
        <Badge tone={application ? 'brand' : 'neutral'} className="pc-ctx-card__badge">
          {application ? application.status_label : m.connect_context_no_application()}
        </Badge>
      </div>
      <Link to={employerAppPath(`/tin-tuyen-dung/${job.public_id}`)} target="_blank" className="pc-ctx-card__job">
        {job.title}
      </Link>
      {(meta.length > 0 || job.stopped) && (
        <p className="pc-ctx-card__meta">
          {meta.join(' · ')}
          {job.stopped && ` · ${m.connect_card_job_stopped()}`}
        </p>
      )}
      <div className="pc-ctx-card__actions">
        {application && (
          <Button
            size="sm"
            block
            icon={<FileUserIcon aria-hidden />}
            onClick={() => onOpenApplication(application)}
          >
            {m.connect_context_open_short()}
          </Button>
        )}
        <Button
          size="sm"
          block
          icon={<CalendarIcon aria-hidden />}
          disabled={!application || !conversation.can_send}
          onClick={onSchedule}
        >
          {m.connect_context_schedule_short()}
        </Button>
      </div>
    </div>
  )
}
