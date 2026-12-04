import { ChevronDownIcon, TriangleAlertIcon, UsersIcon } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { storeThreadMessage, useOpenConnect } from '@/entities/messaging/conversation'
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
import { toast } from '@/shared/lib/toast'
import { Button, DatePicker, Dialog, Field, Input, Segmented, Select, Textarea, TimeField } from '@/shared/ui/core'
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
      <TriangleAlertIcon aria-hidden />
      <span>
        {conflicts.map((item) => m.interview_form_conflict({
          time: interviewTimeRange(item.starts_at, (new Date(item.ends_at) - new Date(item.starts_at)) / 60_000),
          people: item.people.join(', '),
        })).join(' · ')}
      </span>
    </p>
  )
}

/**
 * Đồng nghiệp cùng công ty có tài khoản ProCV cùng dự buổi: mặc định một dòng tóm tắt người
 * đã chọn, bấm thì mở danh sách gọn (cuộn trong khung, không đẩy vỡ hộp thoại).
 */
function InterviewerPicker({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const query = useQuery({ queryKey: interviewKeys.interviewers(), queryFn: getInterviewers, staleTime: 60_000 })
  const colleagues = query.data || []
  if (!query.isLoading && !colleagues.length) return null
  const toggle = (publicId) => onChange(value.includes(publicId) ? value.filter((item) => item !== publicId) : [...value, publicId])
  const chosen = colleagues.filter((person) => value.includes(person.public_id)).map((person) => person.name)
  return (
    <Field group label={m.interview_form_interviewers()}>
      <button
        type="button"
        className="ds-control iv-pick"
        aria-expanded={open}
        aria-controls={listId}
        disabled={query.isLoading}
        onClick={() => setOpen(!open)}
      >
        <UsersIcon aria-hidden className="iv-pick__icon" />
        <span className="iv-pick__value" data-empty={!chosen.length || undefined}>
          {chosen.length ? chosen.join(', ') : m.interview_form_interviewers_pick({ count: colleagues.length })}
        </span>
        {chosen.length > 0 && <span className="iv-pick__count">{chosen.length}</span>}
        <ChevronDownIcon aria-hidden className="iv-pick__chevron" />
      </button>
      {open && (
        <div id={listId} className="iv-pick__panel">
          <ul className="iv-pick__list">
            {colleagues.map((person) => (
              <li key={person.public_id}>
                <label
                  className="iv-pick__row"
                  data-blocked={!person.eligible || undefined}
                  title={person.eligible ? person.email : m.interview_form_interviewer_blocked()}
                >
                  <input
                    type="checkbox"
                    aria-label={person.name}
                    checked={value.includes(person.public_id)}
                    disabled={!person.eligible && !value.includes(person.public_id)}
                    onChange={() => toggle(person.public_id)}
                  />
                  <strong>{person.name}</strong>
                  <small>
                    {person.eligible
                      ? [person.position, person.email].filter(Boolean).join(' · ')
                      : m.interview_form_interviewer_blocked_short()}
                  </small>
                </label>
              </li>
            ))}
          </ul>
          <p className="iv-pick__hint">{m.interview_form_interviewers_hint()}</p>
        </div>
      )}
    </Field>
  )
}

/**
 * The one form to schedule, reschedule or edit an interview, wherever the recruiter
 * stands (Connect, the application drawer, Kanban, the calendar page).
 * - `target`: `{ application }` (the server opens the conversation) or `{ conversation }`
 *   (a Connect conversation object, the card lands in its thread).
 * - `mode`: create | reschedule | edit; `previous` is the interview being moved or edited.
 * - `initialDate` (`YYYY-MM-DD`): day picked on the month calendar, 09:00 suggested.
 * - `onStatusOnly`: when moving to "Phỏng vấn" without a time yet ("Chỉ chuyển trạng thái").
 */
export default function ScheduleInterviewModal({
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

  const who = candidateName || conversation?.counterpart?.name || ''
  const job = jobTitle || conversation?.job?.title || ''

  return (
    <Dialog
      open
      size="lg"
      title={TITLES[mode]()}
      description={who || job ? m.interview_form_for({ name: who, job }) : undefined}
      dismissible={!mutation.isPending}
      onClose={onClose}
      footerStart={onStatusOnly && (
        <Button variant="ghost" onClick={() => { onStatusOnly(); onClose() }}>{m.interview_form_status_only()}</Button>
      )}
      footer={(
        <>
          <Button disabled={mutation.isPending} onClick={onClose}>{m.interview_form_cancel()}</Button>
          <Button variant="primary" type="submit" form={formId} loading={mutation.isPending}>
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
          <Field label={m.interview_form_date()} error={errorOf('startsAt')} required>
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
        <Field group label={m.interview_form_mode()} disabled={editing}>
          <Segmented
            block
            value={values.mode}
            onChange={setValue('mode')}
            options={INTERVIEW_MODES.map(([value, label]) => ({ value, label: label(), disabled: editing }))}
          />
        </Field>
        {values.mode === 'onsite' && (
          <Field label={m.interview_form_location()} error={errorOf('location')} required>
            <Input value={values.location} maxLength={255} onChange={set('location')} />
          </Field>
        )}
        {values.mode === 'online' && (
          <Field label={m.interview_form_meeting_url()} error={errorOf('meetingUrl')} required>
            <Input type="url" inputMode="url" placeholder="https://" value={values.meetingUrl} maxLength={500} onChange={set('meetingUrl')} />
          </Field>
        )}
        <InterviewerPicker value={values.interviewers} onChange={setValue('interviewers')} />
        <Field label={m.interview_form_note()} optional>
          <Textarea value={values.note} maxLength={2000} rows={3} onChange={set('note')} placeholder={m.interview_form_note_hint()} />
        </Field>
      </form>
    </Dialog>
  )
}
