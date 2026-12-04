import { FileTextIcon, UserIcon } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { downloadInterviewCalendar, InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { RoundReviewActions, RoundReviewsPanel } from '@/features/employer/interview/review-interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, LinkButton } from '@/shared/ui/core'

const DESCRIPTIONS = {
  interviewer: m.interview_quick_invited,
  evaluator: m.interview_quick_evaluator,
}

/**
 * View of an interview for those who do not own the application: a colleague invited to
 * interview or only to score the round, or the company owner looking at a member's
 * calendar. They join the call, save it to their calendar, end it early and score it
 * (`autoReview` opens their scorecard); the hiring decision stays with the organizer.
 */
export default function InterviewQuickView({ interview, autoReview = false, onClose }) {
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('employer', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })
  const live = isLiveInterview(interview)
  const roundLabel = interviewRoundLabel(interview)
  const candidateName = interview.candidate?.name || ''
  return (
    <Dialog
      open
      title={candidateName || m.interview_title()}
      description={(DESCRIPTIONS[interview.access] || m.interview_quick_company)()}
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
        title={roundLabel}
        actions={(
          <div className="iv-stub__actions">
            <RoundReviewActions interview={interview} roundLabel={roundLabel} candidateName={candidateName} autoReview={autoReview} />
            {live && <Button variant="ghost" loading={download.isPending} onClick={() => download.mutate()}>{m.interview_add_to_calendar()}</Button>}
          </div>
        )}
      >
        <span className="iv-stub__line"><FileTextIcon aria-hidden /> {interview.job?.title}</span>
        {interview.organizer && (
          <span className="iv-stub__line"><UserIcon aria-hidden /> {m.interview_organizer({ name: interview.organizer.name })}</span>
        )}
      </InterviewStub>
      {(interview.display_status === 'done' || interview.reviews?.count > 0) && (
        <div className="mt-3"><RoundReviewsPanel interview={interview} roundLabel={roundLabel} /></div>
      )}
    </Dialog>
  )
}
