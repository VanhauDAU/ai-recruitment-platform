import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { storeThreadMessage, useOpenConnect } from '@/entities/messaging/conversation'
import {
  interviewKeys,
  scheduleApplicationInterview,
  scheduleInterview,
  updateInterview,
} from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, DatePicker, Dialog, Field, Input, Select, Textarea, TimeField } from '@/shared/ui/core'
import {
  DURATION_OPTIONS,
  initialInterviewValues,
  interviewPayload,
  interviewUpdatePayload,
  TIME_STEP_SECONDS,
  toDateInput,
  validateInterview,
} from '../model/interview-form'
import BatchScheduleDialog from './BatchScheduleDialog'
import ConflictHint from './ConflictHint'
import InterviewerPicker from './InterviewerPicker'
import InterviewPlaceFields from './InterviewPlaceFields'
import './manage-interview.css'

const TIME_ERRORS = { required: m.interview_form_starts_at_required, future: m.interview_form_starts_at_future }

const TITLES = {
  create: m.interview_form_title_create,
  reschedule: m.interview_form_title_reschedule,
  edit: m.interview_form_title_edit,
}

/**
 * The one form to schedule, reschedule or edit an interview, wherever the recruiter
 * stands (Connect, the application drawer, Kanban, the calendar page).
 * - `target`: `{ application }` (the server opens the conversation), `{ conversation }`
 *   (a Connect conversation object, the card lands in its thread) or `{ applications }`
 *   (`[{ public_id, name, job }]`: several at once, in two steps — `BatchScheduleDialog`).
 * - `mode`: create | reschedule | edit; `previous` is the interview being moved or edited.
 * - `initialDate` (`YYYY-MM-DD`): day picked on the month calendar, 09:00 suggested.
 * - `onStatusOnly`: when moving to "Phỏng vấn" without a time yet ("Chỉ chuyển trạng thái").
 */
export default function ScheduleInterviewModal(props) {
  return Array.isArray(props.target?.applications) ? <BatchScheduleDialog {...props} /> : <SingleScheduleDialog {...props} />
}

function SingleScheduleDialog({
  target,
  mode = 'create',
  previous = null,
  candidateName = '',
  jobTitle = '',
  roundNumber = 0,
  initialDate = '',
  onStatusOnly,
  onDone,
  onClose,
}) {
  const queryClient = useQueryClient()
  const openConnect = useOpenConnect('employer')
  const formId = useId()
  const editing = mode === 'edit'
  const [values, setValues] = useState(() => initialInterviewValues({ previous, mode, roundNumber, initialDate }))
  const [errors, setErrors] = useState({})
  const [today] = useState(() => toDateInput(new Date()))
  const setValue = (key) => (value) => setValues((current) => ({ ...current, [key]: value }))
  const set = (key) => (event) => setValue(key)(event.target.value)
  const conversation = target?.conversation

  const mutation = useMutation({
    mutationFn: () => {
      if (editing) return updateInterview(previous.public_id, interviewUpdatePayload(values))
      // Đổi giờ thay đúng vòng `previous`; không có thì thêm một vòng mới.
      const payload = { ...interviewPayload(values), ...(mode === 'reschedule' ? { replaces: previous.public_id } : {}) }
      if (conversation) return scheduleInterview(conversation.public_id, payload)
      return scheduleApplicationInterview({ application: target.application, ...payload })
    },
    onSuccess: (result) => {
      if (conversation && !editing) storeThreadMessage(queryClient, 'employer', conversation.public_id, result)
      queryClient.invalidateQueries({ queryKey: interviewKeys.all })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      if (target?.application) queryClient.invalidateQueries({ queryKey: applicationKeys.history(target.application) })
      const conversationId = result?.conversation_public_id
      if (editing) toast.success(m.interview_form_saved())
      else if (conversationId) {
        toast.success(m.interview_form_sent(), {
          action: { label: m.interview_open_chat(), onClick: () => openConnect(conversationId) },
        })
      } else toast.success(m.interview_form_sent())
      onDone?.(result)
      onClose()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_form_failed())),
  })

  const submit = (event) => {
    event.preventDefault()
    const next = validateInterview(values, { editing })
    setErrors(next)
    if (!Object.keys(next).length) mutation.mutate()
  }
  const pending = mutation.isPending

  const who = candidateName || conversation?.counterpart?.name || ''
  const job = jobTitle || conversation?.job?.title || ''

  return (
    <Dialog
      open
      size="lg"
      title={TITLES[mode]()}
      description={who || job ? m.interview_form_for({ name: who, job }) : undefined}
      dismissible={!pending}
      onClose={onClose}
      footerStart={onStatusOnly && (
        <Button variant="ghost" onClick={() => { onStatusOnly(); onClose() }}>{m.interview_form_status_only()}</Button>
      )}
      footer={(
        <>
          <Button disabled={pending} onClick={onClose}>{m.interview_form_cancel()}</Button>
          <Button variant="primary" type="submit" form={formId} loading={pending}>
            {editing ? m.interview_form_save() : m.interview_form_send()}
          </Button>
        </>
      )}
    >
      {mode === 'reschedule' && <p className="iv-form__notice">{m.interview_form_reconfirm()}</p>}
      {previous?.candidate_note && mode !== 'edit' && (
        <p className="iv-form__notice iv-form__notice--quote">{m.interview_form_candidate_note({ note: previous.candidate_note })}</p>
      )}
      <form id={formId} noValidate onSubmit={submit} className="iv-form">
        <Field label={m.interview_form_round()}>
          <Input
            value={values.roundName}
            maxLength={100}
            placeholder={values.roundHint ? m.interview_round({ number: values.roundHint }) : m.interview_form_round_placeholder()}
            onChange={set('roundName')}
          />
        </Field>
        <div className="iv-form__when">
          <Field label={m.interview_form_date()} error={errors.startsAt ? TIME_ERRORS[errors.startsAt]() : ''} required>
            <DatePicker value={values.date} min={today} disabled={editing} onChange={setValue('date')} />
          </Field>
          <Field label={m.interview_form_time()} required>
            <TimeField value={values.time} step={TIME_STEP_SECONDS} disabled={editing} invalid={Boolean(errors.startsAt)} onChange={setValue('time')} />
          </Field>
          <Field label={m.interview_form_duration()}>
            <Select
              value={values.duration}
              disabled={editing}
              onChange={setValue('duration')}
              options={DURATION_OPTIONS.map((minutes) => ({ value: String(minutes), label: m.interview_duration({ minutes }) }))}
            />
          </Field>
        </div>
        {editing
          ? <p className="iv-form__hint">{m.interview_form_edit_locked()}</p>
          : <ConflictHint values={values} exclude={mode === 'reschedule' ? previous?.public_id : ''} />}
        <InterviewPlaceFields values={values} errors={errors} disabled={editing} onChange={(key, value) => setValue(key)(value)} />
        <InterviewerPicker value={values.interviewers} onChange={setValue('interviewers')} />
        <Field label={m.interview_form_note()} optional>
          <Textarea value={values.note} maxLength={2000} rows={3} onChange={set('note')} placeholder={m.interview_form_note_hint()} />
        </Field>
      </form>
    </Dialog>
  )
}
