import api from '@/shared/api/client'
import { triggerBlobDownload } from '@/shared/lib/download-blob'

// Hợp đồng: docs/04-api/openapi.yaml (tag messaging) và ADR-0035.

/** Employer calendar: `{ date_from, date_to }` (YYYY-MM-DD) or `{ application }`, plus filters. */
export async function getInterviews(params = {}) {
  const { data } = await api.get('/employer/interviews/', { params })
  return data
}

/** `{ today, this_week, this_month, upcoming, awaiting, reschedule_requested }`. */
export async function getInterviewSummary(params = {}) {
  const { data } = await api.get('/employer/interviews/summary/', { params })
  return data
}

/** Opens (or reuses) the application's conversation; returns the calendar interview. */
export async function scheduleApplicationInterview(payload) {
  const { data } = await api.post('/employer/interviews/', payload)
  return data
}

/** Returns the interview Message (`kind=interview`) of that conversation. */
export async function scheduleInterview(conversationId, payload) {
  const { data } = await api.post(`/employer/conversations/${conversationId}/interviews/`, payload)
  return data
}

/** Round name, interviewers, place or note; a new time goes through `schedule*` again. */
export async function updateInterview(interviewId, payload) {
  const { data } = await api.patch(`/employer/interviews/${interviewId}/`, payload)
  return data
}

export async function cancelInterview(interviewId, note = '') {
  const { data } = await api.post(`/employer/interviews/${interviewId}/cancel/`, note ? { note } : {})
  return data
}

/** `action`: accept | decline | reschedule. */
export async function respondToInterview(interviewId, { action, note = '' }) {
  const { data } = await api.post(`/candidate/interviews/${interviewId}/respond/`, note ? { action, note } : { action })
  return data
}

/** Busy slots of the organizer and the chosen interviewers overlapping the proposed time. */
export async function getInterviewConflicts({ startsAt, duration, interviewers = [], exclude = '' }) {
  const { data } = await api.get('/employer/interviews/conflicts/', {
    params: {
      starts_at: startsAt,
      duration_minutes: duration,
      interviewers: interviewers.join(',') || undefined,
      exclude: exclude || undefined,
    },
  })
  return data
}

/** Colleagues of the same company who may join an interview. */
export async function getInterviewers() {
  const { data } = await api.get('/employer/interviewers/')
  return data
}

/** `when`: upcoming | past. */
export async function getCandidateInterviews(when = 'upcoming') {
  const { data } = await api.get('/candidate/interviews/', { params: { when } })
  return data
}

/** Saves the `.ics` of one interview; `portal` is 'employer' or 'candidate'. */
export async function downloadInterviewCalendar(portal, interviewId) {
  const { data } = await api.get(`/${portal}/interviews/${interviewId}/calendar.ics`, { responseType: 'blob' })
  triggerBlobDownload(data, `phong-van-${interviewId}.ics`)
}
