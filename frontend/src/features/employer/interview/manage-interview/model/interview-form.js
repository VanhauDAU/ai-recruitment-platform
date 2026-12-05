import { emailProblem } from '@/shared/lib/email-input'

export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120]
export const GAP_OPTIONS = [0, 5, 10, 15, 30]
export const TIME_STEP_SECONDS = 15 * 60
export const MAX_REVIEWERS = 10
export const BLANK_REVIEWER = { name: '', email: '' }

const pad = (number) => String(number).padStart(2, '0')

export function toDateInput(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function toTimeInput(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function startOf(values) {
  if (!values.date || !values.time) return null
  const start = new Date(`${values.date}T${values.time}`)
  return Number.isNaN(start.getTime()) ? null : start
}

export function initialInterviewValues({ previous = null, mode = 'create', roundNumber = 0, initialDate = '', now = new Date() } = {}) {
  const start = previous && mode === 'edit' ? new Date(previous.starts_at) : null
  const suggested = initialDate && !start
    ? (initialDate === toDateInput(now) && now.getHours() >= 9 ? '' : '09:00')
    : ''
  return {
    roundName: previous?.round_name || '',
    roundHint: roundNumber,
    date: start ? toDateInput(start) : initialDate,
    time: start ? toTimeInput(start) : suggested,
    duration: String(previous?.duration_minutes || 60),
    mode: previous?.mode || 'onsite',
    location: previous?.location || '',
    meetingUrl: previous?.meeting_url || '',
    reviewers: [],
    notifyReviewers: false,
    note: previous?.note || '',
    internalNote: previous?.internal_note || '',
    arrangement: 'sequence',
    gap: '0',
  }
}

export function batchStarts(values, count) {
  const start = startOf(values)
  if (!start) return []
  const step = values.arrangement === 'same' ? 0 : (Number(values.duration) + Number(values.gap)) * 60_000
  return Array.from({ length: count }, (_, index) => new Date(start.getTime() + index * step))
}

export function batchSpanMinutes(values, count) {
  const duration = Number(values.duration)
  if (values.arrangement === 'same' || count < 2) return duration
  return count * duration + (count - 1) * Number(values.gap)
}

export function batchPayload(values, applicationIds) {
  const { starts_at: _start, ...shared } = interviewPayload(values)
  const starts = batchStarts(values, applicationIds.length)
  return {
    ...shared,
    slots: applicationIds.map((application, index) => ({ application, starts_at: starts[index].toISOString() })),
  }
}

const filledReviewer = (row) => Boolean(row.name.trim() || row.email.trim())

/** Người chấm đã nhập (bỏ dòng trống), email chữ thường. */
export function reviewerRows(values) {
  return (values.reviewers || []).filter(filledReviewer).map((row) => ({ name: row.name.trim(), email: row.email.trim().toLowerCase() }))
}

/** Lỗi từng dòng người chấm: tên trống; email trống, sai cấu trúc, trùng dòng khác, hoặc email đã
 * sửa đuôi khi gõ nhầm đuôi phổ biến (``{ suggestion }``). */
export function reviewerErrors(rows) {
  const emails = rows.map((row) => row.email.trim().toLowerCase())
  return rows.map((row, index) => {
    if (!filledReviewer(row)) return null
    const error = {}
    if (!row.name.trim()) error.name = 'required'
    const problem = emails[index] ? emailProblem(emails[index]) : 'required'
    if (problem === 'required' || problem === 'invalid') error.email = problem
    else if (problem) error.email = { suggestion: problem }
    else if (emails.indexOf(emails[index]) !== index) error.email = 'duplicate'
    return Object.keys(error).length ? error : null
  })
}

export function validateInterview(values, { now = new Date(), editing = false } = {}) {
  const errors = {}
  if (!editing) {
    const start = startOf(values)
    if (!start) errors.startsAt = 'required'
    else if (start <= now) errors.startsAt = 'future'
    const reviewers = reviewerErrors(values.reviewers || [])
    if (reviewers.some(Boolean)) errors.reviewers = reviewers
  }
  if (values.mode === 'onsite' && !values.location.trim()) errors.location = 'required'
  if (values.mode === 'online' && !/^https?:\/\/\S+$/i.test(values.meetingUrl.trim())) errors.meetingUrl = 'invalid'
  return errors
}

export function interviewUpdatePayload(values) {
  return {
    round_name: values.roundName.trim(),
    location: values.mode === 'onsite' ? values.location.trim() : '',
    meeting_url: values.mode === 'online' ? values.meetingUrl.trim() : '',
    note: values.note.trim(),
    internal_note: values.internalNote.trim(),
  }
}

export function interviewPayload(values) {
  return {
    ...interviewUpdatePayload(values),
    starts_at: startOf(values).toISOString(),
    duration_minutes: Number(values.duration),
    mode: values.mode,
    reviewers: reviewerRows(values),
    notify_reviewers: Boolean(values.notifyReviewers),
  }
}
