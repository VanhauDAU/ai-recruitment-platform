import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { storeThreadMessage } from '@/entities/messaging/conversation'
import { interviewKeys, respondToInterview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { Button, Dialog, Field, Textarea } from '@/shared/ui/core'

const NOTE_MAX = 500

/**
 * Candidate answer on a proposed interview (accept, ask for another time, decline) as
 * the action row of an `InterviewStub` — in the Connect thread (`conversationId`) and
 * on the candidate's interview page.
 */
export default function InterviewResponse({ interview, conversationId = '' }) {
  const queryClient = useQueryClient()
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
      <Button variant="link" loading={mutation.isPending && mutation.variables?.action === 'accept'} onClick={() => mutation.mutate({ action: 'accept' })}>
        {m.interview_accept()}
      </Button>
      <Button variant="ghost" onClick={() => setAsking('reschedule')}>{m.interview_ask_reschedule()}</Button>
      <Button variant="ghost" danger onClick={() => setAsking('decline')}>{m.interview_decline()}</Button>
      <Dialog
        open={Boolean(asking)}
        size="sm"
        title={reschedule ? m.interview_ask_reschedule_title() : m.interview_decline_title()}
        description={reschedule ? m.interview_ask_reschedule_hint() : m.interview_decline_hint()}
        dismissible={!mutation.isPending}
        onClose={() => setAsking(null)}
        footer={(
          <>
            <Button disabled={mutation.isPending} onClick={() => setAsking(null)}>{m.interview_close()}</Button>
            <Button
              variant="primary"
              danger={!reschedule}
              disabled={reschedule && !note.trim()}
              loading={mutation.isPending}
              onClick={() => mutation.mutate({ action: asking, note: note.trim() })}
            >
              {reschedule ? m.interview_ask_reschedule_submit() : m.interview_decline()}
            </Button>
          </>
        )}
      >
        <Field label={m.interview_response_note()} required={reschedule} optional={!reschedule}>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={NOTE_MAX}
            rows={3}
            placeholder={reschedule ? m.interview_ask_reschedule_placeholder() : m.interview_response_note_placeholder()}
          />
        </Field>
      </Dialog>
    </div>
  )
}
