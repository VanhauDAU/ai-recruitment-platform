import { ArrowLeftIcon, ArrowRightIcon, CalendarClockIcon, TriangleAlertIcon } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { interviewKeys, scheduleApplicationInterviews } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Button, DatePicker, Dialog, Field, Input, Segmented, Select, Textarea, TimeField } from '@/shared/ui/core'
import {
  batchPayload,
  batchSpanMinutes,
  batchStarts,
  DURATION_OPTIONS,
  GAP_OPTIONS,
  initialInterviewValues,
  TIME_STEP_SECONDS,
  toDateInput,
  validateInterview,
} from '../model/interview-form'
import useInterviewConflicts, { conflictText, slotConflicts } from '../model/use-interview-conflicts'
import BatchSlots from './BatchSlots'
import InterviewerPicker from './InterviewerPicker'
import InterviewPlaceFields from './InterviewPlaceFields'

const TIME_ERRORS = { required: m.interview_form_starts_at_required, future: m.interview_form_starts_at_future }
const STEPS = [
  { key: 'time', label: m.interview_batch_step_time },
  { key: 'place', label: m.interview_batch_step_place },
]

/** Hai bước đánh số ở đầu form; bước đã qua bấm được để quay lại. */
function Steps({ step, onBack }) {
  return (
    <ol className="iv-steps" aria-label={m.interview_batch_steps()}>
      {STEPS.map((item, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'next'
        return (
          <li key={item.key} className="iv-steps__item" data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
            <button type="button" disabled={state !== 'done'} onClick={onBack}>
              <span className="iv-steps__number">{index + 1}</span>
              {item.label()}
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/**
 * Đặt lịch nhiều hồ sơ một lần, theo hai bước: (1) ngày giờ, cách xếp (nối tiếp/cùng giờ)
 * và thứ tự từng người; (2) hình thức, nơi phỏng vấn, đồng nghiệp, ghi chú. Hồ sơ gửi lỗi
 * ở lại kèm lý do và form quay về bước 1 để sửa giờ.
 */
export default function BatchScheduleDialog({ target, initialDate = '', onDone, onClose }) {
  const queryClient = useQueryClient()
  const formId = useId()
  const [step, setStepState] = useState(0)
  // Mốc đổi bước: bấm đúp "Tiếp tục" không được tính luôn là "Gửi" ở bước 2.
  const [steppedAt, setSteppedAt] = useState(0)
  const setStep = (next) => {
    setStepState(next)
    setSteppedAt(Date.now())
  }
  const [values, setValues] = useState(() => initialInterviewValues({ initialDate }))
  const [errors, setErrors] = useState({})
  const [today] = useState(() => toDateInput(new Date()))
  const [queue, setQueue] = useState(target.applications)
  const [failures, setFailures] = useState({})
  const setValue = (key) => (value) => setValues((current) => ({ ...current, [key]: value }))
  const set = (key) => (event) => setValue(key)(event.target.value)
  const many = queue.length > 1
  const sequence = many && values.arrangement === 'sequence'
  const starts = batchStarts(values, queue.length)
  const ends = starts.length ? new Date(starts[0].getTime() + batchSpanMinutes(values, queue.length) * 60_000) : null
  // Một lần dò cho cả quãng, rồi chia về đúng buổi của từng ứng viên.
  const conflicts = useInterviewConflicts(values, { duration: batchSpanMinutes(values, queue.length) })
  const warnings = slotConflicts(conflicts, starts, Number(values.duration)).map((items) => items.map(conflictText).join(' · '))
  const clashing = queue.filter((_item, index) => warnings[index])

  const mutation = useMutation({
    mutationFn: () => scheduleApplicationInterviews(batchPayload(values, queue.map((item) => item.public_id))),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: interviewKeys.all })
      queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterLists() })
      const failed = Object.fromEntries(result.results.filter((row) => row.error).map((row) => [row.application, row.error]))
      if (!Object.keys(failed).length) {
        toast.success(m.interview_batch_sent({ count: result.created }))
        onDone?.(result)
        onClose()
        return
      }
      // Giữ lại hồ sơ chưa gửi được kèm lý do, quay về bước giờ để sửa rồi gửi lại.
      if (result.created) toast.warning(m.interview_batch_partial({ sent: result.created, total: result.results.length }))
      else toast.error(m.interview_batch_none())
      setQueue((items) => items.filter((item) => failed[item.public_id]))
      setFailures(failed)
      setStep(0)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_form_failed())),
  })

  const submit = (event) => {
    event.preventDefault()
    const found = validateInterview(values)
    // Bước 1 chỉ kiểm giờ; bước 2 kiểm thêm nơi phỏng vấn.
    const next = step === 0 ? (found.startsAt ? { startsAt: found.startsAt } : {}) : found
    setErrors(next)
    if (Object.keys(next).length) return
    if (step === 0) setStep(1)
    else if (Date.now() - steppedAt > 500) mutation.mutate()
  }

  const summary = starts.length > 0 && m.interview_batch_summary({
    date: new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short', day: '2-digit', month: '2-digit' }).format(starts[0]),
    from: formatClockTime(starts[0]),
    to: formatClockTime(ends),
    count: queue.length,
  })

  return (
    <Dialog
      open
      size="lg"
      title={m.interview_batch_title({ count: queue.length })}
      dismissible={!mutation.isPending}
      onClose={onClose}
      footerStart={step === 1 && (
        <Button variant="ghost" icon={<ArrowLeftIcon aria-hidden />} disabled={mutation.isPending} onClick={() => setStep(0)}>
          {m.interview_batch_back()}
        </Button>
      )}
      footer={(
        <>
          <Button disabled={mutation.isPending} onClick={onClose}>{m.interview_form_cancel()}</Button>
          {step === 0 ? (
            <Button variant="primary" type="submit" form={formId}>
              {m.interview_batch_next()}
              <ArrowRightIcon aria-hidden />
            </Button>
          ) : (
            <Button variant="primary" type="submit" form={formId} loading={mutation.isPending}>
              {m.interview_batch_send({ count: queue.length })}
            </Button>
          )}
        </>
      )}
    >
      <Steps step={step} onBack={() => setStep(0)} />
      <form id={formId} noValidate onSubmit={submit} className="iv-form">
        {step === 0 ? (
          <>
            {many && (
              <Segmented
                block
                aria-label={m.interview_batch_arrangement()}
                value={values.arrangement}
                onChange={setValue('arrangement')}
                options={[
                  { value: 'sequence', label: m.interview_batch_sequence() },
                  { value: 'same', label: m.interview_batch_same() },
                ]}
              />
            )}
            <div className="iv-form__when" data-columns={sequence ? 4 : 3}>
              <Field label={m.interview_form_date()} error={errors.startsAt ? TIME_ERRORS[errors.startsAt]() : ''} required>
                <DatePicker value={values.date} min={today} onChange={setValue('date')} />
              </Field>
              <Field label={sequence ? m.interview_batch_first_time() : m.interview_form_time()} required>
                <TimeField value={values.time} step={TIME_STEP_SECONDS} invalid={Boolean(errors.startsAt)} onChange={setValue('time')} />
              </Field>
              <Field label={many ? m.interview_batch_duration() : m.interview_form_duration()}>
                <Select
                  value={values.duration}
                  onChange={setValue('duration')}
                  options={DURATION_OPTIONS.map((minutes) => ({ value: String(minutes), label: m.interview_duration({ minutes }) }))}
                />
              </Field>
              {sequence && (
                <Field label={m.interview_batch_gap()}>
                  <Select
                    value={values.gap}
                    onChange={setValue('gap')}
                    options={GAP_OPTIONS.map((minutes) => ({
                      value: String(minutes),
                      label: minutes ? m.interview_duration({ minutes }) : m.interview_batch_gap_none(),
                    }))}
                  />
                </Field>
              )}
            </div>
            <BatchSlots
              items={queue}
              starts={starts}
              duration={Number(values.duration)}
              errors={failures}
              warnings={warnings}
              disabled={mutation.isPending}
              onChange={setQueue}
            />
          </>
        ) : (
          <>
            {summary && (
              <p className="iv-form__summary">
                <CalendarClockIcon aria-hidden />
                <span>{summary}</span>
                <Button size="sm" variant="ghost" onClick={() => setStep(0)}>{m.interview_batch_edit_time()}</Button>
              </p>
            )}
            <InterviewPlaceFields values={values} errors={errors} onChange={(key, value) => setValue(key)(value)} />
            <Field label={m.interview_form_round()}>
              <Input value={values.roundName} maxLength={100} placeholder={m.interview_form_round_placeholder()} onChange={set('roundName')} />
            </Field>
            <InterviewerPicker value={values.interviewers} onChange={setValue('interviewers')} />
            {clashing.length > 0 && (
              <p className="iv-form__warning" role="status">
                <TriangleAlertIcon aria-hidden />
                <span>
                  {m.interview_batch_conflicts({
                    count: clashing.length,
                    total: queue.length,
                    names: clashing.map((item) => item.name).join(', '),
                  })}
                </span>
              </p>
            )}
            <Field label={m.interview_form_note()} optional>
              <Textarea value={values.note} maxLength={2000} rows={2} onChange={set('note')} placeholder={m.interview_form_note_hint()} />
            </Field>
          </>
        )}
      </form>
    </Dialog>
  )
}
