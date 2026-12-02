import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { storeThreadMessage } from '@/entities/messaging/conversation'
import { interviewKeys, respondToInterview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { Button, Dialog } from '@/shared/ui/connect-kit'

const NOTE_MAX = 500

/**
 * Candidate answer on a proposed interview (accept, ask for another time, decline) as
 * the action row of an `InterviewStub` — in the Connect thread (`conversationId`) and
 * on the candidate's interview page.
 */
export default function InterviewResponse({ interview, conversationId = '' }) {
  const queryClient = useQueryClient()
  const noteId = useId()
  const [asking, setAsking] = useState(null)
  const [note, setNote] = useState('')
  const mutation = useMutation({
    mutationFn: (payload) => respondToInterview(interview.public_id, payload),
    onSuccess: (card) => {
      if (conversationId) storeThreadMessage(queryClient, 'candidate', conversationId, card)
      queryClient.invalidateQueries({ queryKey: interviewKeys.all })
      setAsking(null)
      setNote('')
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_respond_failed())),
  })
  if (!interview.actions?.respond) return null

  const reschedule = asking === 'reschedule'
  return (
    <div className="iv-stub__actions">
      <Button variant="accent" loading={mutation.isPending && mutation.variables?.action === 'accept'} onClick={() => mutation.mutate({ action: 'accept' })}>
        {m.interview_accept()}
      </Button>
      <Button onClick={() => setAsking('reschedule')}>{m.interview_ask_reschedule()}</Button>
      <Button variant="danger" onClick={() => setAsking('decline')}>{m.interview_decline()}</Button>
      <Dialog
        open={Boolean(asking)}
        title={reschedule ? m.interview_ask_reschedule_title() : m.interview_decline_title()}
        onClose={() => setAsking(null)}
        footer={(
          <>
            <Button onClick={() => setAsking(null)}>{m.interview_close()}</Button>
            <Button
              variant={reschedule ? 'primary' : 'danger'}
              disabled={reschedule && !note.trim()}
              loading={mutation.isPending}
              onClick={() => mutation.mutate({ action: asking, note: note.trim() })}
            >
              {reschedule ? m.interview_ask_reschedule_submit() : m.interview_decline()}
            </Button>
          </>
        )}
      >
        <p className="pc-dialog__hint">{reschedule ? m.interview_ask_reschedule_hint() : m.interview_decline_hint()}</p>
        <label className="pc-field" htmlFor={noteId}>
          <span className="pc-field__label">{m.interview_response_note()}</span>
          <textarea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder={reschedule ? m.interview_ask_reschedule_placeholder() : m.interview_response_note_placeholder()}
            className="pc-input pc-input--area"
          />
        </label>
      </Dialog>
    </div>
  )
}
