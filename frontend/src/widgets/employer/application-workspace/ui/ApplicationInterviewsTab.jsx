import { CalendarOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Alert, Button, Empty, Skeleton } from 'antd'
import { Link } from 'react-router'
import { applicationKeys, getRecruiterApplicationInterviews } from '@/entities/application/application'
import { connectPath, useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { getIntlLocale, m } from '@/shared/config/i18n'


const MODE_LABELS = {
  onsite: m.employer_workspace_app_interview_mode_onsite(),
  online: m.employer_workspace_app_interview_mode_online(),
  phone: m.employer_workspace_app_interview_mode_phone(),
}
const STATUS_LABELS = {
  proposed: m.employer_workspace_app_interview_status_proposed(),
  accepted: m.employer_workspace_app_interview_status_accepted(),
  declined: m.employer_workspace_app_interview_status_declined(),
  reschedule_requested: m.employer_workspace_app_interview_status_reschedule_requested(),
  cancelled: m.employer_workspace_app_interview_status_cancelled(),
  superseded: m.employer_workspace_app_interview_status_superseded(),
}
const STATUS_TONES = { proposed: 'amber', accepted: 'emerald', reschedule_requested: 'orange', declined: 'red', cancelled: 'slate', superseded: 'slate' }
const ACTIVE = ['proposed', 'accepted', 'reschedule_requested']

function when(interview) {
  const start = new Date(interview.starts_at)
  const end = new Date(start.getTime() + interview.duration_minutes * 60_000)
  const time = (date) => date.toLocaleTimeString(getIntlLocale(), { hour: '2-digit', minute: '2-digit' })
  const day = start.toLocaleDateString(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  return `${time(start)} – ${time(end)} · ${day}`
}

function InterviewItem({ interview, current }) {
  const place = interview.mode === 'online' ? interview.meeting_url : interview.location
  return (
    <li className={`aw-interview${current ? ' is-current' : ''}`}>
      <div className="aw-interview__head">
        <strong>{when(interview)}</strong>
        <span className={`ws-pill ws-pill--status ws-tone-${STATUS_TONES[interview.status] || 'slate'}`}>{STATUS_LABELS[interview.status] || interview.status}</span>
      </div>
      <p className="aw-interview__meta">{[MODE_LABELS[interview.mode], place].filter(Boolean).join(' · ')}</p>
      {interview.note && <p className="aw-interview__note">{interview.note}</p>}
      {interview.candidate_note && (
        <p className="aw-interview__note"><span>{m.employer_workspace_app_interview_candidate_note()}</span> “{interview.candidate_note}”</p>
      )}
    </li>
  )
}

/**
 * Lịch phỏng vấn của hồ sơ. Hẹn hoặc đổi lịch mở hội thoại ProCV Connect của hồ sơ,
 * nơi có form hẹn và ứng viên trả lời ngay trên thẻ lịch.
 */
export default function ApplicationInterviewsTab({ application }) {
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  const start = useStartConversation('employer')
  const query = useQuery({
    queryKey: applicationKeys.interviews(application.public_id),
    queryFn: () => getRecruiterApplicationInterviews(application.public_id),
  })
  const interviews = query.data || []
  const active = interviews.find((item) => ACTIVE.includes(item.status))
  const canSchedule = connectEnabled && !['withdrawn', 'rejected'].includes(application.status) && !application.candidate_blocked

  return (
    <section className="aw-card space-y-4" aria-labelledby="application-interviews-title">
      <div className="aw-card__head">
        <h3 id="application-interviews-title">{m.employer_workspace_app_tab_interviews()}</h3>
        {canSchedule && (
          <Button type="primary" icon={<CalendarOutlined />} loading={start.isPending} onClick={() => start.mutate({ application: application.public_id })}>
            {active ? m.employer_workspace_app_interview_reschedule() : m.employer_workspace_app_schedule_interview()}
          </Button>
        )}
      </div>
      <p className="aw-card__hint">{m.employer_workspace_app_interview_hint()}</p>
      {query.isLoading && <Skeleton active paragraph={{ rows: 3 }} />}
      {query.isError && (
        <Alert type="error" showIcon title={m.employer_workspace_app_interview_load_error()} action={<Button size="small" onClick={() => query.refetch()}>{m.employer_workspace_retry()}</Button>} />
      )}
      {!query.isLoading && !query.isError && interviews.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={m.employer_workspace_app_interview_empty()} />
      )}
      {interviews.length > 0 && (
        <ol className="aw-interviews">
          {interviews.map((interview) => <InterviewItem key={interview.public_id} interview={interview} current={interview === active} />)}
        </ol>
      )}
      {active && (
        <Link className="aw-link" to={connectPath('employer', active.conversation)}>{m.employer_workspace_app_interview_open_chat()}</Link>
      )}
    </section>
  )
}
