import { CalendarIcon, HistoryIcon } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { connectPath, connectTarget } from '@/entities/messaging/conversation'
import { InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { useSiteSettings } from '@/entities/system/site-settings'
import { InterviewActions } from '@/features/employer/interview/manage-interview'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Button, EmptyState, SkeletonText, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { calendarLinkOf, canScheduleInterview, useApplicationInterviews } from '../model/interview-rounds'

/**
 * Các vòng phỏng vấn của hồ sơ, mới nhất trên cùng. Nhiều vòng có thể cùng sắp diễn ra
 * (tô sáng, đủ thao tác); "Thêm vòng" luôn tạo vòng mới, "Đổi giờ" chỉ thay đúng vòng đó.
 * Lịch đã bị thay gom vào "Lịch đã thay đổi".
 */
export default function ApplicationInterviewsTab({ application, candidateName, onSchedule }) {
  const connectEnabled = useSiteSettings().settings.connect_enabled === true
  // Đang ở trang lịch (Sheet mở từ đó) thì không cần lối "Xem trên lịch".
  const onCalendar = useLocation().pathname === employerAppPath('/lich-phong-van')
  const [showReplaced, setShowReplaced] = useState(false)
  const { query, rounds, replaced, next } = useApplicationInterviews(application.public_id)
  const canSchedule = canScheduleInterview(application, connectEnabled) && Boolean(onSchedule)
  const conversationId = rounds[0]?.conversation_public_id || replaced[0]?.conversation_public_id

  const open = (mode, previous = null) => onSchedule(application, { mode, previous, roundNumber: rounds.length + 1 })

  return (
    <Panel
      className="max-w-4xl"
      title={m.employer_workspace_app_tab_interviews()}
      description={m.interview_tab_hint()}
      actions={canSchedule && (
        <Button variant="primary" size="sm" icon={<CalendarIcon aria-hidden />} onClick={() => open('create')}>
          {rounds.length ? m.interview_add_round() : m.interview_schedule()}
        </Button>
      )}
      bodyClassName="flex flex-col gap-4"
    >
      {query.isLoading && <SkeletonText lines={3} />}
      {query.isError && (
        <Alert tone="danger" title={m.interview_load_failed()} action={<Button size="sm" onClick={() => query.refetch()}>{m.interview_retry()}</Button>} />
      )}
      {query.isSuccess && rounds.length === 0 && <EmptyState compact icon={<CalendarIcon />} title={m.interview_empty()} />}
      {rounds.length > 0 && (
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
          {[...rounds].reverse().map((interview, index) => (
            <li key={interview.public_id}>
              <InterviewStub
                interview={interview}
                title={interviewRoundLabel(interview, rounds.length - index)}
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
          ))}
        </ol>
      )}
      {replaced.length > 0 && (
        <div>
          <Button variant="ghost" size="sm" icon={<HistoryIcon aria-hidden />} aria-expanded={showReplaced} onClick={() => setShowReplaced((value) => !value)}>
            {m.interview_replaced({ count: replaced.length })}
          </Button>
          {showReplaced && (
            <ol className="m-0 mt-2.5 flex list-none flex-col gap-2.5 p-0 opacity-85">
              {replaced.map((interview) => (
                <li key={interview.public_id}><InterviewStub interview={interview} showNotes={false} /></li>
              ))}
            </ol>
          )}
        </div>
      )}
      {(conversationId || (next && !onCalendar)) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px]">
          {conversationId && <TextLink to={connectPath('employer', conversationId)} target={connectTarget('employer')}>{m.interview_open_chat()}</TextLink>}
          {next && !onCalendar && <TextLink to={employerAppPath(calendarLinkOf(next))}>{m.interview_view_on_calendar()}</TextLink>}
        </div>
      )}
    </Panel>
  )
}
