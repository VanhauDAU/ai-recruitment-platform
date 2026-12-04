import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EllipsisIcon } from 'lucide-react'
import { useState } from 'react'
import { applicationKeys, decideApplicationStatus } from '@/entities/application/application'
import { conversationKeys, storeThreadMessage } from '@/entities/messaging/conversation'
import {
  cancelInterview,
  downloadInterviewCalendar,
  getInterviewReviews,
  getInterviews,
  interviewKeys,
  interviewRoundLabel,
  isLiveInterview,
  pendingReviewers,
} from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { Button, Dialog, Field, IconButton, LinkButton, Menu, Textarea } from '@/shared/ui/core'

const NOTE_MAX = 500

export default function InterviewActions({
  interview,
  candidateName = '',
  conversationId = '',
  onReschedule,
  onEdit,
  showCalendar = true,
  menu = false,
  children = null,
}) {
  const queryClient = useQueryClient()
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
  const board = useQuery({
    queryKey: interviewKeys.reviews(interview.public_id),
    queryFn: () => getInterviewReviews(interview.public_id),
    enabled: Boolean(deciding),
  }).data
  const pending = pendingReviewers(board)
  const history = useQuery({
    queryKey: interviewKeys.ofApplication(interview.application_public_id),
    queryFn: () => getInterviews({ application: interview.application_public_id }),
    enabled: Boolean(deciding && interview.application_public_id),
  }).data
  const ordered = (Array.isArray(history) ? history : history?.results || [])
    .filter((item) => item.status !== 'superseded')
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
  const toCancel = ordered
    .map((item, index) => ({ item, label: interviewRoundLabel(item, index + 1) }))
    .filter(({ item }) => isLiveInterview(item) && new Date(item.starts_at) > new Date())
  const download = useMutation({
    mutationFn: () => downloadInterviewCalendar('employer', interview.public_id),
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_calendar_failed())),
  })

  const live = isLiveInterview(interview)
  const joinable = live && interview.mode === 'online' && interview.meeting_url
  const rescheduleRequested = interview.status === 'reschedule_requested'
  const reschedule = actions.reschedule && onReschedule ? () => onReschedule(interview) : null
  const edit = actions.edit && onEdit ? () => onEdit(interview) : null
  const addToCalendar = showCalendar && live ? () => download.mutate() : null
  const secondary = [
    reschedule && !rescheduleRequested && { key: 'reschedule', label: m.interview_reschedule(), onSelect: reschedule },
    edit && { key: 'edit', label: m.interview_edit(), onSelect: edit },
    addToCalendar && { key: 'calendar', label: m.interview_add_to_calendar(), disabled: download.isPending, onSelect: addToCalendar },
    actions.cancel && { key: 'cancel', label: m.interview_cancel(), danger: true, onSelect: () => setCancelling(true) },
  ].filter(Boolean)
  if (!children && !actions.cancel && !actions.decide && !actions.reschedule && !actions.edit && !joinable && !showCalendar) return null

  return (
    <div className="iv-stub__actions" data-menu={menu || undefined}>
      {children}
      {actions.decide && (
        <>
          <Button variant="link" onClick={() => setDeciding('accepted')}>{m.interview_decide_accept()}</Button>
          <Button variant="ghost" danger onClick={() => setDeciding('rejected')}>{m.interview_decide_reject()}</Button>
        </>
      )}
      {joinable && <LinkButton variant="link" href={interview.meeting_url}>{m.interview_join()}</LinkButton>}
      {menu ? (
        <>
          {rescheduleRequested && reschedule && <Button variant="link" onClick={reschedule}>{m.interview_reschedule()}</Button>}
          {secondary.length > 0 && (
            <Menu
              trigger={<IconButton className="iv-stub__more" label={m.interview_more_actions()}><EllipsisIcon aria-hidden /></IconButton>}
              items={secondary}
            />
          )}
        </>
      ) : (
        <>
          {reschedule && (
            <Button variant={rescheduleRequested ? 'link' : 'ghost'} onClick={reschedule}>{m.interview_reschedule()}</Button>
          )}
          {edit && <Button variant="ghost" onClick={edit}>{m.interview_edit()}</Button>}
          {addToCalendar && (
            <Button variant="ghost" loading={download.isPending} onClick={addToCalendar}>{m.interview_add_to_calendar()}</Button>
          )}
          {actions.cancel && <Button variant="ghost" danger onClick={() => setCancelling(true)}>{m.interview_cancel()}</Button>}
        </>
      )}
      <ConfirmActionModal
        open={Boolean(deciding)}
        danger={deciding === 'rejected'}
        title={deciding === 'accepted' ? m.interview_decide_accept_title() : m.interview_decide_reject_title()}
        description={(
          <>
            {m.interview_decide_text({ name: candidateName })}
            {board && <span className="mt-2 block">{m.interview_decide_reviews({ count: board.results.length })}</span>}
            {pending > 0 && <span className="mt-1 block text-warning">{m.interview_decide_reviews_pending({ count: pending })}</span>}
            {toCancel.length > 0 && (
              <span className="mt-2 block text-warning">
                {m.interview_decide_cancels({ rounds: toCancel.map(({ item, label }) => `${label} (${formatDateTime(item.starts_at)})`).join(', ') })}
              </span>
            )}
          </>
        )}
        cancelText={m.interview_close()}
        confirmText={deciding === 'accepted' ? m.interview_decide_accept() : m.interview_decide_reject()}
        confirmLoading={decision.isPending}
        onCancel={() => setDeciding(null)}
        onConfirm={() => decision.mutate(deciding)}
      />
      <Dialog
        open={cancelling}
        size="sm"
        title={m.interview_cancel_title()}
        description={m.interview_cancel_text({ name: candidateName, time: formatDateTime(interview.starts_at) })}
        dismissible={!cancel.isPending}
        onClose={() => setCancelling(false)}
        footer={(
          <>
            <Button disabled={cancel.isPending} onClick={() => setCancelling(false)}>{m.interview_close()}</Button>
            <Button variant="primary" danger loading={cancel.isPending} onClick={() => cancel.mutate()}>{m.interview_cancel()}</Button>
          </>
        )}
      >
        <Field label={m.interview_cancel_note()} optional>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={NOTE_MAX} rows={3} />
        </Field>
      </Dialog>
    </div>
  )
}
