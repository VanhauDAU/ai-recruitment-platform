import api from '@/shared/api/client'

export async function submitJobApplication({
  jobPublicId,
  cvPublicId,
  versionPublicId,
  coverLetter = '',
  preferredLocationIds = [],
  allowAiAnalysis = false,
  dataProcessingConsent,
  contactName = '',
  contactEmail = '',
  contactPhone = '',
  campaignRef = '',
}) {
  const { data } = await api.post('/candidate/applications/', {
    job_public_id: jobPublicId,
    cv_public_id: cvPublicId,
    version_public_id: versionPublicId,
    cover_letter: coverLetter,
    preferred_location_ids: preferredLocationIds,
    allow_ai_analysis: allowAiAnalysis,
    data_processing_consent: dataProcessingConsent,
    contact_name: contactName,
    contact_email: contactEmail,
    contact_phone: contactPhone,
    ...(campaignRef ? { campaign_ref: campaignRef } : {}),
  })
  return data
}

export async function withdrawCandidateApplication(publicId) {
  const { data } = await api.post(`/candidate/applications/${publicId}/withdraw/`)
  return data
}

export async function remindRecruiterOfApplication(publicId) {
  const { data } = await api.post(`/candidate/applications/${publicId}/remind/`)
  return data
}

export async function getRecruiterApplicationSubmissions(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/submissions/`)
  return data
}

export async function getApplicationRules() {
  const { data } = await api.get('/public/applications/rules/')
  return data
}

export async function getCandidateApplications() {
  const { data } = await api.get('/candidate/applications/')
  return data.results || data
}

export async function getRecruiterApplication(publicId) {
  const { data } = await api.get(`/employer/applications/${encodeURIComponent(publicId)}/`)
  return data
}

export async function getRecruiterApplicationPage(params = {}) {
  const { data } = await api.get('/employer/applications/', { params })
  return Array.isArray(data)
    ? { count: data.length, next: null, previous: null, results: data }
    : data
}

export async function getRecruiterApplicationSummary(params = {}) {
  const { data } = await api.get('/employer/applications/summary/', { params })
  return data
}

export async function decideApplicationStatuses(publicIds, status) {
  const { data } = await api.post('/employer/applications/bulk-status/', { public_ids: publicIds, status })
  return data
}

export async function exportRecruiterApplications(params = {}) {
  const { data, headers } = await api.get('/employer/applications/export/', {
    params,
    paramsSerializer: { indexes: null },
    responseType: 'blob',
  })
  return {
    blob: data,
    filename: headers['content-disposition']?.match(/filename="?([^"]+)"?/)?.[1]
      || `danh-sach-ho-so-${new Date().toISOString().slice(0, 10)}.xlsx`,
  }
}

const REPORT_PDF_POLL_MS = 1000
const REPORT_PDF_MAX_POLLS = 45
const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function extractFilename(headers, fallback) {
  return headers?.['content-disposition']?.match(/filename="?([^"]+)"?/)?.[1] || fallback
}

export async function previewInterviewReport(payload = {}) {
  const { data } = await api.post('/employer/applications/interview-report/preview/', payload)
  return data
}

export async function exportInterviewReportXlsx(payload = {}) {
  const { data, headers } = await api.post('/employer/applications/interview-report/export/', payload, {
    responseType: 'blob',
  })
  return {
    blob: data,
    filename: extractFilename(headers, `bao-cao-phong-van-${new Date().toISOString().slice(0, 10)}.xlsx`),
  }
}

export async function exportInterviewReportPdf(payload = {}) {
  const base = '/employer/applications/interview-report/export-pdf/'
  const { data: queued } = await api.post(base, payload)
  const resultUrl = `${base}${queued.token}/`
  for (let poll = 0; poll < REPORT_PDF_MAX_POLLS; poll += 1) {
    await waitMs(REPORT_PDF_POLL_MS)
    const { data: job } = await api.get(resultUrl)
    if (job.status === 'failed') throw new Error('Interview report PDF failed')
    if (job.status === 'ready') {
      const { data, headers } = await api.get(resultUrl, {
        params: { download: 1 },
        responseType: 'blob',
      })
      return {
        blob: data,
        filename: extractFilename(headers, `bao-cao-phong-van-${new Date().toISOString().slice(0, 10)}.pdf`),
      }
    }
  }
  throw new Error('Interview report PDF timed out')
}

export async function deleteRecruiterApplications(payload, params) {
  const { data } = await api.post('/employer/applications/delete/', payload, { params })
  return data
}

export async function updateApplicationAssessment(publicId, payload) {
  const { data } = await api.patch(`/employer/applications/${publicId}/`, payload)
  return data
}

export async function decideApplicationStatus(publicId, status) {
  const { data } = await api.post(`/employer/applications/${publicId}/status/`, { status })
  return data
}

export async function undoApplicationStatusChange(publicId) {
  const { data } = await api.post(`/employer/applications/${publicId}/status/undo/`)
  return data
}

export async function requestApplicationCvExport(publicId) {
  const { data } = await api.post(`/employer/applications/${publicId}/cv/exports/`)
  return data
}

export async function getApplicationCvExport(publicId, exportId) {
  const { data } = await api.get(`/employer/applications/${publicId}/cv/exports/${exportId}/`)
  return data
}

export async function downloadApplicationCv(downloadUrl) {
  const { data } = await api.get(downloadUrl, { responseType: 'blob' })
  return data
}

export async function getApplicationCvFile(publicId, { download = false } = {}) {
  const { data } = await api.get(`/employer/applications/${publicId}/cv/file/`, {
    params: download ? { download: 1 } : undefined,
    responseType: 'blob',
  })
  return data
}

export async function getRecruiterApplicationSnapshot(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/cv/`)
  return data
}

export async function getRecruiterApplicationMatch(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/ai-match/`)
  return data
}

export async function getRecruiterApplicationCvProfile(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/extracted-profile/`)
  return data
}

export async function getApplicationHistory(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/history/`)
  return data.results || data
}

export async function getApplicationReviewLinks(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/review-links/`)
  return data
}

export async function createApplicationReviewLink(publicId, payload) {
  const { data } = await api.post(`/employer/applications/${publicId}/review-links/`, payload)
  return data
}

export async function remindApplicationReviewLink(publicId, linkId) {
  await api.post(`/employer/applications/${publicId}/review-links/${linkId}/remind/`)
}

export async function saveMyScreeningReview(publicId, payload) {
  const { data } = await api.put(`/employer/applications/${publicId}/reviews/mine/`, payload)
  return data
}

export async function saveProxyScreeningReview(publicId, payload, reviewId = null) {
  const { data } = reviewId
    ? await api.patch(`/employer/applications/${publicId}/reviews/${reviewId}/`, payload)
    : await api.post(`/employer/applications/${publicId}/reviews/`, payload)
  return data
}

export async function deleteProxyScreeningReview(publicId, reviewId) {
  await api.delete(`/employer/applications/${publicId}/reviews/${reviewId}/`)
}

export async function revokeApplicationReviewLink(publicId, linkId) {
  const { data } = await api.post(`/employer/applications/${publicId}/review-links/${linkId}/revoke/`)
  return data
}

export async function getApplicationReviews(publicId) {
  const { data } = await api.get(`/employer/applications/${publicId}/reviews/`)
  return data
}

export async function getPublicApplicationReview(token) {
  const { data } = await api.get(`/public/application-reviews/${encodeURIComponent(token)}/`)
  return data
}

export async function getPublicApplicationReviewCvFile(token) {
  const { data } = await api.get(`/public/application-reviews/${encodeURIComponent(token)}/cv-file/`, { responseType: 'blob' })
  return data
}

export async function submitPublicApplicationReview(token, payload) {
  const { data } = await api.put(`/public/application-reviews/${encodeURIComponent(token)}/`, payload)
  return data
}

export async function getCandidateBlocks(page = 1) {
  const { data } = await api.get('/employer/candidate-blocks/', { params: { page } })
  return data
}

export async function blockCandidate(payload) {
  const { data } = await api.post('/employer/candidate-blocks/', payload)
  return data
}

export async function liftCandidateBlock(publicId) {
  const { data } = await api.post(`/employer/candidate-blocks/${publicId}/lift/`)
  return data
}

export async function getTalentPool(params = {}) {
  const { data } = await api.get('/employer/talent-pool/', { params })
  return data
}

export async function addToTalentPool(payload) {
  const { data } = await api.post('/employer/talent-pool/', payload)
  return data
}

export async function removeFromTalentPool(publicId) {
  await api.delete(`/employer/talent-pool/${publicId}/`)
}

export async function getTalentSuggestions(jobPublicId) {
  const { data } = await api.get('/employer/talent-pool/suggestions/', { params: { job: jobPublicId } })
  return data
}

export async function inviteFromTalentPool(publicId, jobPublicId) {
  await api.post(`/employer/talent-pool/${publicId}/invite/`, { job_public_id: jobPublicId })
}

export async function getMyTalentPools() {
  const { data } = await api.get('/candidate/talent-pools/mine/')
  return data.results || data
}

export async function withdrawFromTalentPool(publicId) {
  await api.post(`/candidate/talent-pools/mine/${publicId}/withdraw/`)
}

export async function getMyConnectionInvitations() {
  const { data } = await api.get('/candidate/connection-invitations/')
  return data.results || data
}

export async function respondToConnectionInvitation(publicId, accept) {
  const { data } = await api.post(`/candidate/connection-invitations/${publicId}/respond/`, { accept })
  return data
}

export async function sendApplicationReviewLink(publicId, linkId) {
  await api.post(`/employer/applications/${publicId}/review-links/${linkId}/send/`)
}

export async function getReviewContacts(query = '') {
  const { data } = await api.get('/employer/review-contacts/', { params: query ? { q: query } : {} })
  return data
}
