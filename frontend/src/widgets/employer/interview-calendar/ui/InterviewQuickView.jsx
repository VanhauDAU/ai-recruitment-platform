import { FileTextIcon, UserIcon } from 'lucide-react'
import { useMutation } from '@tanstack/react-query'
import { downloadInterviewCalendar, InterviewStub, interviewRoundLabel, isLiveInterview } from '@/entities/messaging/interview'
import { RoundReviewActions, RoundReviewsSummary } from '@/features/employer/interview/review-interview'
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
 * `renderCv(interview)` (composed by the page): interviewers and evaluators read the
 * submitted CV and its extracted profile beside the round while it is live.
 */
export default function InterviewQuickView({ interview, autoReview = false, renderCv, onClose }) {
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('employer', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })
  const live = isLiveInterview(interview)
  const roundLabel = interviewRoundLabel(interview)
  const candidateName = interview.candidate?.name || ''
  const cv = renderCv && interview.application_public_id ? renderCv(interview) : null
  const details = (
    <div className="flex min-w-0 flex-col gap-3">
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
        <RoundReviewsSummary interview={interview} roundLabel={roundLabel} />
      )}
    </div>
  )
  return (
    <Dialog
      open
      size={cv ? 'xl' : 'md'}
      className={cv ? 'ic-quick--cv' : undefined}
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
      {cv ? <div className="ic-quick__grid">{details}{cv}</div> : details}
    </Dialog>
  )
}
