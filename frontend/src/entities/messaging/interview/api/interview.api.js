import api from '@/shared/api/client'
import { triggerBlobDownload } from '@/shared/lib/download-blob'

export async function getInterviews(params = {}) {
  const { data } = await api.get('/employer/interviews/', { params })
  return data
}

export async function getInterviewSummary(params = {}) {
  const { data } = await api.get('/employer/interviews/summary/', { params })
  return data
}

export async function scheduleApplicationInterview(payload) {
  const { data } = await api.post('/employer/interviews/', payload)
  return data
}

export async function scheduleApplicationInterviews(payload) {
  const { data } = await api.post('/employer/interviews/batch/', payload)
  return data
}

export async function scheduleInterview(conversationId, payload) {
  const { data } = await api.post(`/employer/conversations/${conversationId}/interviews/`, payload)
  return data
}

export async function updateInterview(interviewId, payload) {
  const { data } = await api.patch(`/employer/interviews/${interviewId}/`, payload)
  return data
}

export async function cancelInterview(interviewId, note = '') {
  const { data } = await api.post(`/employer/interviews/${interviewId}/cancel/`, note ? { note } : {})
  return data
}

export async function respondToInterview(interviewId, { action, note = '' }) {
  const { data } = await api.post(`/candidate/interviews/${interviewId}/respond/`, note ? { action, note } : { action })
  return data
}

export async function getInterviewConflicts({ startsAt, duration, reviewers = [], exclude = '' }) {
  const { data } = await api.get('/employer/interviews/conflicts/', {
    params: {
      starts_at: startsAt,
      duration_minutes: duration,
      reviewers: reviewers.join(',') || undefined,
      exclude: exclude || undefined,
    },
  })
  return data
}

export async function getCandidateInterviews(when = 'upcoming') {
  const { data } = await api.get('/candidate/interviews/', { params: { when } })
  return data
}

export async function downloadInterviewCalendar(portal, interviewId) {
  const { data } = await api.get(`/${portal}/interviews/${interviewId}/calendar.ics`, { responseType: 'blob' })
  triggerBlobDownload(data, `phong-van-${interviewId}.ics`)
}

export async function endInterview(interviewId) {
  const { data } = await api.post(`/employer/interviews/${interviewId}/end/`)
  return data
}

export async function getInterviewReviews(interviewId) {
  const { data } = await api.get(`/employer/interviews/${interviewId}/reviews/`)
  return data
}

export async function saveMyInterviewReview(interviewId, payload) {
  const { data } = await api.put(`/employer/interviews/${interviewId}/reviews/mine/`, payload)
  return data
}

export async function saveProxyInterviewReview(interviewId, payload, reviewId = null) {
  const { data } = reviewId
    ? await api.patch(`/employer/interviews/${interviewId}/reviews/${reviewId}/`, payload)
    : await api.post(`/employer/interviews/${interviewId}/reviews/`, payload)
  return data
}

export async function deleteProxyInterviewReview(interviewId, reviewId) {
  await api.delete(`/employer/interviews/${interviewId}/reviews/${reviewId}/`)
}

export async function exportInterviews(payload) {
  const response = await api.post('/employer/interviews/export/', payload, { responseType: 'blob' })
  return response.data
}

const EXPORT_PDF_POLL_MS = 1000
const EXPORT_PDF_MAX_POLLS = 45
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function exportInterviewsPdf(payload) {
  const base = '/employer/interviews/export/pdf/'
  const { data: queued } = await api.post(base, payload)
  const resultUrl = `${base}${queued.token}/`
  for (let poll = 0; poll < EXPORT_PDF_MAX_POLLS; poll += 1) {
    await wait(EXPORT_PDF_POLL_MS)
    const { data: job } = await api.get(resultUrl)
    if (job.status === 'failed') throw new Error('Interview schedule PDF failed')
    if (job.status === 'ready') {
      const { data } = await api.get(resultUrl, { params: { download: 1 }, responseType: 'blob' })
      return data
    }
  }
  throw new Error('Interview schedule PDF timed out')
}
