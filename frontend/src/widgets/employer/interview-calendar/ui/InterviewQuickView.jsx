import { FileTextIcon, UserIcon } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { downloadInterviewCalendar, InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { Button, Dialog, LinkButton } from '@/shared/ui/core'

/**
 * Read-only view of an interview for those who do not own the application: a colleague
 * invited to interview, or the company owner looking at a member's calendar. They join
 * the call or save it to their calendar; the hiring work stays with the organizer.
 */
export default function InterviewQuickView({ interview, onClose }) {
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('employer', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })
  const live = isLiveInterview(interview)
  return (
    <Dialog
      open
      title={interview.candidate?.name || m.interview_title()}
      description={interview.access === 'interviewer' ? m.interview_quick_invited() : m.interview_quick_company()}
      onClose={onClose}
      footer={(
        <>
          <Button onClick={onClose}>{m.interview_close()}</Button>
          {live && interview.mode === 'online' && interview.meeting_url && (
            <LinkButton variant="primary" href={interview.meeting_url}>{m.interview_join()}</LinkButton>
          )}
        </>
      )}
    >
      <InterviewStub
        interview={interview}
        title={interviewRoundLabel(interview)}
        actions={live ? (
          <div className="iv-stub__actions">
            <Button variant="ghost" loading={download.isPending} onClick={() => download.mutate()}>{m.interview_add_to_calendar()}</Button>
          </div>
        ) : null}
      >
        <span className="iv-stub__line"><FileTextIcon aria-hidden /> {interview.job?.title}</span>
        {interview.organizer && (
          <span className="iv-stub__line"><UserIcon aria-hidden /> {m.interview_organizer({ name: interview.organizer.name })}</span>
        )}
      </InterviewStub>
    </Dialog>
  )
}
