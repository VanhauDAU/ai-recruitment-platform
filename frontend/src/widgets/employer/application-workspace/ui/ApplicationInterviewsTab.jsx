import { CalendarOutlined, HistoryOutlined } from '@ant-design/icons'
import { Skeleton } from 'antd'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { connectPath } from '@/entities/messaging/conversation'
import { InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { useSiteSettings } from '@/entities/system/site-settings'
import { InterviewActions } from '@/features/employer/interview/manage-interview'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { calendarLinkOf, canScheduleInterview, useApplicationInterviews } from '../model/interview-rounds'

/**
 * Các vòng phỏng vấn của hồ sơ, mới nhất trên cùng. Nhiều vòng có thể cùng sắp diễn ra
 * (tô sáng, đủ thao tác); "Thêm vòng" luôn tạo vòng mới, "Đổi giờ" chỉ thay đúng vòng đó.
 * Lịch đã bị thay gom vào "Lịch đã thay đổi".
 */
export default function ApplicationInterviewsTab({ application, candidateName, onSchedule }) {
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  // Đang ở trang lịch (drawer mở từ đó) thì không cần lối "Xem trên lịch".
  const onCalendar = useLocation().pathname === employerAppPath('/lich-phong-van')
  const [showReplaced, setShowReplaced] = useState(false)
  const { query, rounds, replaced, next } = useApplicationInterviews(application.public_id)
  const canSchedule = canScheduleInterview(application, connectEnabled) && Boolean(onSchedule)
  const conversationId = rounds[0]?.conversation_public_id || replaced[0]?.conversation_public_id

  const open = (mode, previous = null) => onSchedule(application, { mode, previous, roundNumber: rounds.length + 1 })

  return (
    <section className="aw-card space-y-4" aria-labelledby="application-interviews-title">
      <div className="aw-card__head">
        <h3 id="application-interviews-title">{m.employer_workspace_app_tab_interviews()}</h3>
        {canSchedule && (
          <button type="button" className="aw-iv-cta" onClick={() => open('create')}>
            <CalendarOutlined aria-hidden />
            {rounds.length ? m.interview_add_round() : m.interview_schedule()}
          </button>
        )}
      </div>
      <p className="aw-card__hint">{m.interview_tab_hint()}</p>
      {query.isLoading && <Skeleton active paragraph={{ rows: 3 }} />}
      {query.isError && (
        <p className="aw-iv-error" role="alert">
          {m.interview_load_failed()}{' '}
          <button type="button" className="aw-link" onClick={() => query.refetch()}>{m.interview_retry()}</button>
        </p>
      )}
      {query.isSuccess && rounds.length === 0 && (
        <div className="aw-iv-empty">
          <CalendarOutlined aria-hidden />
          <p>{m.interview_empty()}</p>
        </div>
      )}
      {rounds.length > 0 && (
        <ol className="aw-iv-rounds">
          {[...rounds].reverse().map((interview, index) => {
            const number = rounds.length - index
            return (
              <li key={interview.public_id}>
                <InterviewStub
                  interview={interview}
                  title={interviewRoundLabel(interview, number)}
                  current={isLiveInterview(interview)}
                  actions={(
                    <InterviewActions
                      interview={interview}
                      candidateName={candidateName}
                      conversationId={interview.conversation_public_id || ''}
                      onReschedule={(item) => open('reschedule', item)}
                      onEdit={(item) => open('edit', item)}
                    />
                  )}
                />
              </li>
            )
          })}
        </ol>
      )}
      {replaced.length > 0 && (
        <div className="aw-iv-replaced">
          <button type="button" className="aw-link" aria-expanded={showReplaced} onClick={() => setShowReplaced((value) => !value)}>
            <HistoryOutlined aria-hidden /> {m.interview_replaced({ count: replaced.length })}
          </button>
          {showReplaced && (
            <ol className="aw-iv-rounds aw-iv-rounds--quiet">
              {replaced.map((interview) => (
                <li key={interview.public_id}><InterviewStub interview={interview} showNotes={false} /></li>
              ))}
            </ol>
          )}
        </div>
      )}
      {(conversationId || (next && !onCalendar)) && (
        <div className="aw-iv-links">
          {conversationId && <Link className="aw-link" to={connectPath('employer', conversationId)}>{m.interview_open_chat()}</Link>}
          {next && !onCalendar && (
            <Link className="aw-link" to={employerAppPath(calendarLinkOf(next))}>
              {m.interview_view_on_calendar()}
            </Link>
          )}
        </div>
      )}
    </section>
  )
}
