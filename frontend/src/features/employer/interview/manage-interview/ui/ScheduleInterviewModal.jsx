import { WarningOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { applicationKeys } from '@/entities/application/application'
import { connectPath, storeThreadMessage } from '@/entities/messaging/conversation'
import {
  getInterviewConflicts,
  getInterviewers,
  INTERVIEW_MODES,
  interviewKeys,
  interviewTimeRange,
  scheduleApplicationInterview,
  scheduleInterview,
  updateInterview,
} from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { Button, Dialog } from '@/shared/ui/connect-kit'
import {
  DURATION_OPTIONS,
  initialInterviewValues,
  interviewPayload,
  interviewUpdatePayload,
  startOf,
  TIME_STEP_SECONDS,
  toDateInput,
  validateInterview,
} from '../model/interview-form'
import './manage-interview.css'

const ERROR_TEXT = {
  startsAt: { required: m.interview_form_starts_at_required, future: m.interview_form_starts_at_future },
  location: { required: m.interview_form_location_required },
  meetingUrl: { invalid: m.interview_form_meeting_url_invalid },
}

const TITLES = {
  create: m.interview_form_title_create,
  reschedule: m.interview_form_title_reschedule,
  edit: m.interview_form_title_edit,
}

function Field({ id, label, error, hint, children }) {
  return (
    <div className="pc-field">
      <label htmlFor={id} className="pc-field__label">{label}</label>
      {children}
      {hint}
      {error && <p id={`${id}-error`} className="pc-field__error">{error}</p>}
    </div>
  )
}

/** Busy colleagues at the chosen time: a warning only, saving stays allowed. */
function ConflictHint({ values, exclude }) {
  const [openedAt] = useState(() => Date.now())
  const start = startOf(values)
  const params = {
    startsAt: start?.toISOString(),
    duration: Number(values.duration),
    interviewers: values.interviewers,
    exclude,
  }
  const query = useQuery({
    queryKey: interviewKeys.conflicts(params),
    queryFn: () => getInterviewConflicts(params),
    enabled: Boolean(start) && start.getTime() > openedAt,
    staleTime: 30_000,
  })
  const conflicts = query.data || []
  if (!conflicts.length) return null
  return (
    <p className="iv-form__warning" role="status">
      <WarningOutlined aria-hidden />
      <span>
        {conflicts.map((item) => m.interview_form_conflict({
          time: interviewTimeRange(item.starts_at, (new Date(item.ends_at) - new Date(item.starts_at)) / 60_000),
          people: item.people.join(', '),
        })).join(' · ')}
      </span>
    </p>
  )
}

function InterviewerPicker({ id, value, onChange }) {
  const query = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 5 * 60_000 })
  const colleagues = query.data || []
  if (!query.isLoading && !colleagues.length) return null
  const blocked = colleagues.some((person) => !person.eligible)
  const toggle = (publicId) => onChange(value.includes(publicId) ? value.filter((item) => item !== publicId) : [...value, publicId])
  return (
    <fieldset className="pc-field" aria-describedby={`${id}-hint`}>
      <legend className="pc-field__label">{m.interview_form_interviewers()}</legend>
      <div className="iv-people">
        {colleagues.map((person) => (
          <label
            key={person.public_id}
            className={`iv-people__chip${person.eligible ? '' : ' is-blocked'}`}
            title={person.eligible ? undefined : m.interview_form_interviewer_blocked()}
          >
            <input
              type="checkbox"
              checked={value.includes(person.public_id)}
              disabled={!person.eligible && !value.includes(person.public_id)}
              onChange={() => toggle(person.public_id)}
            />
            <span>{person.name}</span>
          </label>
        ))}
      </div>
      <p id={`${id}-hint`} className="iv-form__hint">
        {m.interview_form_interviewers_hint()}
        {blocked && ` ${m.interview_form_interviewers_blocked_hint()}`}
      </p>
    </fieldset>
  )
}

/**
 * The one form to schedule, reschedule or edit an interview, wherever the recruiter
 * stands (Connect, the application drawer, Kanban, the calendar page).
 * - `target`: `{ application }` (the server opens the conversation) or `{ conversation }`
 *   (a Connect conversation object, the card lands in its thread).
 * - `mode`: create | reschedule | edit; `previous` is the interview being moved or edited.
 * - `onStatusOnly`: when moving to "Phỏng vấn" without a time yet ("Chỉ chuyển trạng thái").
 */
export default function ScheduleInterviewModal({
  target,
  mode = 'create',
  previous = null,
  candidateName = '',
  jobTitle = '',
  roundNumber = 0,
  onStatusOnly,
  onDone,
  onClose,
}) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const formId = useId()
  const editing = mode === 'edit'
  const [values, setValues] = useState(() => initialInterviewValues({ previous, mode, roundNumber }))
  const [errors, setErrors] = useState({})
  const [today] = useState(() => toDateInput(new Date()))
  const set = (key) => (event) => setValues((current) => ({ ...current, [key]: event.target.value }))
  const errorOf = (key) => (errors[key] ? ERROR_TEXT[key][errors[key]]() : '')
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
          action: { label: m.interview_open_chat(), onClick: () => navigate(connectPath('employer', conversationId)) },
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

  const who = candidateName || conversation?.counterpart?.name || ''
  const job = jobTitle || conversation?.job?.title || ''

  return (
    <Dialog
      open
      className="iv-form-dialog"
      title={TITLES[mode]()}
      onClose={onClose}
      footer={(
        <>
          {onStatusOnly && (
            <Button variant="muted" className="iv-form__secondary" onClick={() => { onStatusOnly(); onClose() }}>
              {m.interview_form_status_only()}
            </Button>
          )}
          <Button variant="ink" onClick={onClose}>{m.interview_form_cancel()}</Button>
          <Button variant="primary" type="submit" form={formId} loading={mutation.isPending}>
            {editing ? m.interview_form_save() : m.interview_form_send()}
          </Button>
        </>
      )}
    >
      {(who || job) && <p className="pc-dialog__hint">{m.interview_form_for({ name: who, job })}</p>}
      {mode === 'reschedule' && <p className="iv-form__notice">{m.interview_form_reconfirm()}</p>}
      {previous?.candidate_note && mode !== 'edit' && (
        <p className="iv-form__notice iv-form__notice--quote">{m.interview_form_candidate_note({ note: previous.candidate_note })}</p>
      )}
      <form id={formId} noValidate onSubmit={submit} className="pc-form">
        <Field id={`${formId}-round`} label={m.interview_form_round()}>
          <input
            id={`${formId}-round`}
            value={values.roundName}
            maxLength={100}
            placeholder={values.roundHint ? m.interview_round({ number: values.roundHint }) : m.interview_form_round_placeholder()}
            onChange={set('roundName')}
            className="pc-input"
          />
        </Field>
        <div className="iv-form__when">
          <Field id={`${formId}-date`} label={m.interview_form_date()} error={errorOf('startsAt')}>
            <input
              id={`${formId}-date`}
              type="date"
              value={values.date}
              min={today}
              disabled={editing}
              onChange={set('date')}
              aria-invalid={Boolean(errors.startsAt)}
              aria-describedby={errors.startsAt ? `${formId}-date-error` : undefined}
              className="pc-input"
            />
          </Field>
          <Field id={`${formId}-time`} label={m.interview_form_time()}>
            <input
              id={`${formId}-time`}
              type="time"
              step={TIME_STEP_SECONDS}
              value={values.time}
              disabled={editing}
              onChange={set('time')}
              aria-invalid={Boolean(errors.startsAt)}
              className="pc-input"
            />
          </Field>
          <Field id={`${formId}-duration`} label={m.interview_form_duration()}>
            <select id={`${formId}-duration`} value={values.duration} disabled={editing} onChange={set('duration')} className="pc-input">
              {DURATION_OPTIONS.map((minutes) => <option key={minutes} value={minutes}>{m.interview_duration({ minutes })}</option>)}
            </select>
          </Field>
        </div>
        {editing
          ? <p className="iv-form__hint">{m.interview_form_edit_locked()}</p>
          : <ConflictHint values={values} exclude={mode === 'reschedule' ? previous?.public_id : ''} />}
        <fieldset className="pc-field" disabled={editing}>
          <legend className="pc-field__label">{m.interview_form_mode()}</legend>
          <div className="pc-segmented">
            {INTERVIEW_MODES.map(([value, label]) => (
              <label key={value} className="pc-segmented__option">
                <input type="radio" name={`${formId}-mode`} value={value} checked={values.mode === value} onChange={set('mode')} />
                <span>{label()}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {values.mode === 'onsite' && (
          <Field id={`${formId}-location`} label={m.interview_form_location()} error={errorOf('location')}>
            <input
              id={`${formId}-location`}
              value={values.location}
              maxLength={255}
              onChange={set('location')}
              aria-invalid={Boolean(errors.location)}
              className="pc-input"
            />
          </Field>
        )}
        {values.mode === 'online' && (
          <Field id={`${formId}-url`} label={m.interview_form_meeting_url()} error={errorOf('meetingUrl')}>
            <input
              id={`${formId}-url`}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={values.meetingUrl}
              maxLength={500}
              onChange={set('meetingUrl')}
              aria-invalid={Boolean(errors.meetingUrl)}
              className="pc-input"
            />
          </Field>
        )}
        <InterviewerPicker
          id={`${formId}-people`}
          value={values.interviewers}
          onChange={(interviewers) => setValues((current) => ({ ...current, interviewers }))}
        />
        <Field id={`${formId}-note`} label={m.interview_form_note()}>
          <textarea
            id={`${formId}-note`}
            value={values.note}
            maxLength={2000}
            rows={3}
            onChange={set('note')}
            placeholder={m.interview_form_note_hint()}
            className="pc-input pc-input--area"
          />
        </Field>
      </form>
    </Dialog>
  )
}
