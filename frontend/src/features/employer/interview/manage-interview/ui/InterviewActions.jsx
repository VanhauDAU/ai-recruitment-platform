import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { applicationKeys, decideApplicationStatus } from '@/entities/application/application'
import { conversationKeys, storeThreadMessage } from '@/entities/messaging/conversation'
import { cancelInterview, downloadInterviewCalendar, interviewKeys, isLiveInterview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message as toast } from '@/shared/lib/toast'
import { Button, Dialog } from '@/shared/ui/connect-kit'

const NOTE_MAX = 500

/**
 * What the organizer does with one interview, as a row of connect-kit buttons for the
 * `actions` slot of `InterviewStub` (chat card, application drawer, calendar page):
 * join the call, reschedule, edit, cancel with a note for the candidate, and once the
 * accepted interview is over, record the result (Trúng tuyển / Không phù hợp).
 * `conversationId` keeps the Connect thread in sync when the card lives there.
 */
export default function InterviewActions({
  interview,
  candidateName = '',
  conversationId = '',
  onReschedule,
  onEdit,
  showCalendar = true,
}) {
  const queryClient = useQueryClient()
  const noteId = useId()
  const [cancelling, setCancelling] = useState(false)
  const [deciding, setDeciding] = useState(null)
  const [note, setNote] = useState('')
  const actions = interview.actions || {}

  function refresh() {
    queryClient.invalidateQueries({ queryKey: interviewKeys.all })
    queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
    if (conversationId) {
      queryClient.invalidateQueries({ queryKey: conversationKeys.messages('employer', conversationId) })
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail('employer', conversationId) })
    }
  }

  const cancel = useMutation({
    mutationFn: () => cancelInterview(interview.public_id, note.trim()),
    onSuccess: (card) => {
      if (conversationId) storeThreadMessage(queryClient, 'employer', conversationId, card)
      refresh()
      setCancelling(false)
      setNote('')
      toast.success(m.interview_cancelled())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
  })
  const decision = useMutation({
    mutationFn: (status) => decideApplicationStatus(interview.application_public_id, status),
    onSuccess: (_data, status) => {
      setDeciding(null)
      toast.success(status === 'accepted' ? m.interview_decided_accepted() : m.interview_decided_rejected())
      refresh()
      queryClient.invalidateQueries({ queryKey: applicationKeys.all })
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
  })
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('employer', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })

  const live = isLiveInterview(interview)
  const joinable = live && interview.mode === 'online' && interview.meeting_url
  if (!actions.cancel && !actions.decide && !actions.reschedule && !actions.edit && !joinable && !showCalendar) return null

  return (
    <div className="iv-stub__actions">
      {actions.decide && (
        <>
          <Button variant="accent" onClick={() => setDeciding('accepted')}>{m.interview_decide_accept()}</Button>
          <Button variant="danger" onClick={() => setDeciding('rejected')}>{m.interview_decide_reject()}</Button>
        </>
      )}
      {joinable && (
        <a className="pc-btn pc-btn--accent" href={interview.meeting_url} target="_blank" rel="noopener nofollow">
          {m.interview_join()}
        </a>
      )}
      {actions.reschedule && onReschedule && (
        <Button variant={interview.status === 'reschedule_requested' ? 'accent' : 'ink'} onClick={() => onReschedule(interview)}>
          {m.interview_reschedule()}
        </Button>
      )}
      {actions.edit && onEdit && <Button onClick={() => onEdit(interview)}>{m.interview_edit()}</Button>}
      {showCalendar && live && (
        <Button variant="muted" loading={download.isPending} onClick={() => download.mutate()}>{m.interview_add_to_calendar()}</Button>
      )}
      {actions.cancel && <Button variant="danger" onClick={() => setCancelling(true)}>{m.interview_cancel()}</Button>}
      <Dialog
        open={Boolean(deciding)}
        title={deciding === 'accepted' ? m.interview_decide_accept_title() : m.interview_decide_reject_title()}
        onClose={() => setDeciding(null)}
        footer={(
          <>
            <Button onClick={() => setDeciding(null)}>{m.interview_close()}</Button>
            <Button variant="primary" loading={decision.isPending} onClick={() => decision.mutate(deciding)}>
              {deciding === 'accepted' ? m.interview_decide_accept() : m.interview_decide_reject()}
            </Button>
          </>
        )}
      >
        <p className="pc-dialog__hint">{m.interview_decide_text({ name: candidateName })}</p>
      </Dialog>
      <Dialog
        open={cancelling}
        title={m.interview_cancel_title()}
        onClose={() => setCancelling(false)}
        footer={(
          <>
            <Button onClick={() => setCancelling(false)}>{m.interview_close()}</Button>
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>{m.interview_cancel()}</Button>
          </>
        )}
      >
        <p className="pc-dialog__hint">
          {m.interview_cancel_text({ name: candidateName, time: formatDateTime(interview.starts_at) })}
        </p>
        <label className="pc-field" htmlFor={noteId}>
          <span className="pc-field__label">{m.interview_cancel_note()}</span>
          <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)} maxLength={NOTE_MAX} rows={3} className="pc-input pc-input--area" />
        </label>
      </Dialog>
    </div>
  )
}
