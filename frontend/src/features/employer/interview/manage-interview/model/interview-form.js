export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120]
// Nhiều hồ sơ một lần: nghỉ giữa hai buổi khi xếp nối tiếp (phút).
export const GAP_OPTIONS = [0, 5, 10, 15, 30]
// Giờ hẹn chọn theo bước 15 phút (ô time của trình duyệt dùng giây).
export const TIME_STEP_SECONDS = 15 * 60

const pad = (number) => String(number).padStart(2, '0')

/** `YYYY-MM-DD` of a local date (value of `<input type="date">`). */
export function toDateInput(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** `HH:mm` of a local time (value of `<input type="time">`). */
export function toTimeInput(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Local start of the form as a Date, or null while the date or the time is missing. */
export function startOf(values) {
  if (!values.date || !values.time) return null
  const start = new Date(`${values.date}T${values.time}`)
  return Number.isNaN(start.getTime()) ? null : start
}

/**
 * Starting values. `previous` (an interview) prefills a reschedule or an edit: same
 * round, place, people and note; a reschedule leaves the new time empty, an edit
 * keeps it (locked in the form).
 */
export function initialInterviewValues({ previous = null, mode = 'create', roundNumber = 0, initialDate = '', now = new Date() } = {}) {
  const start = previous && mode === 'edit' ? new Date(previous.starts_at) : null
  // Đặt lịch từ một ngày trên lịch tháng: gợi ý 09:00, trừ khi hôm nay đã qua giờ đó.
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
    interviewers: (previous?.interviewers || []).map((person) => person.public_id),
    note: previous?.note || '',
    // Chỉ dùng khi đặt nhiều hồ sơ: `sequence` nối tiếp nhau, `same` cùng một giờ.
    arrangement: 'sequence',
    gap: '0',
  }
}

/**
 * Giờ bắt đầu của từng hồ sơ theo thứ tự đã xếp: nối tiếp (thời lượng + nghỉ) hoặc cùng
 * giờ. Rỗng khi chưa chọn ngày giờ.
 */
export function batchStarts(values, count) {
  const start = startOf(values)
  if (!start) return []
  const step = values.arrangement === 'same' ? 0 : (Number(values.duration) + Number(values.gap)) * 60_000
  return Array.from({ length: count }, (_, index) => new Date(start.getTime() + index * step))
}

/** Phút từ đầu buổi đầu tới cuối buổi cuối, để dò người phỏng vấn bận trong cả quãng. */
export function batchSpanMinutes(values, count) {
  const duration = Number(values.duration)
  if (values.arrangement === 'same' || count < 2) return duration
  return count * duration + (count - 1) * Number(values.gap)
}

/** Body of `POST /employer/interviews/batch/`: shared fields plus one start per application. */
export function batchPayload(values, applicationIds) {
  const { starts_at: _start, ...shared } = interviewPayload(values)
  const starts = batchStarts(values, applicationIds.length)
  return {
    ...shared,
    slots: applicationIds.map((application, index) => ({ application, starts_at: starts[index].toISOString() })),
  }
}

/**
 * Field errors (keys of the form) checked in the browser before the API checks
 * again. An edit keeps its time, so only the place is checked. `now` for tests.
 */
export function validateInterview(values, { now = new Date(), editing = false } = {}) {
  const errors = {}
  if (!editing) {
    const start = startOf(values)
    if (!start) errors.startsAt = 'required'
    else if (start <= now) errors.startsAt = 'future'
  }
  if (values.mode === 'onsite' && !values.location.trim()) errors.location = 'required'
  if (values.mode === 'online' && !/^https?:\/\/\S+$/i.test(values.meetingUrl.trim())) errors.meetingUrl = 'invalid'
  return errors
}

/** Body of `PATCH /employer/interviews/{id}/`: what may change without a new time. */
export function interviewUpdatePayload(values) {
  return {
    round_name: values.roundName.trim(),
    location: values.mode === 'onsite' ? values.location.trim() : '',
    meeting_url: values.mode === 'online' ? values.meetingUrl.trim() : '',
    interviewers: values.interviewers,
    note: values.note.trim(),
  }
}

/** Body of a new proposal (`POST /employer/interviews/` or the conversation route). */
export function interviewPayload(values) {
  return {
    ...interviewUpdatePayload(values),
    starts_at: startOf(values).toISOString(),
    duration_minutes: Number(values.duration),
    mode: values.mode,
  }
}
