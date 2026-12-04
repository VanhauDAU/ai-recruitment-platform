import client from '@/shared/api/client'

async function data(request) {
  const response = await request
  return response.data
}

export function getAdminCompanies(params = {}, { signal } = {}) {
  return data(client.get('/admin/companies/', { params, signal }))
}

export function getAdminCompanySummary({ signal } = {}) {
  return data(client.get('/admin/companies/summary/', { signal }))
}

export function getAdminCompany(publicId, { signal } = {}) {
  return data(client.get(`/admin/companies/${publicId}/`, { signal }))
}

export function getAdminCompanyRecruiters(publicId, params = {}, { signal } = {}) {
  return data(client.get(`/admin/companies/${publicId}/recruiters/`, {
    params,
    signal,
  }))
}

export function getAdminCompanyPublicPage(publicId, { signal } = {}) {
  return data(client.get(`/admin/companies/${publicId}/public-page/`, { signal }))
}

export function setAdminCompanyPolicyHold(publicId, { action, reason }) {
  return data(client.post(`/admin/companies/${publicId}/policy-hold/`, { action, reason }))
}

export function getAdminCompanyJoinRequests(params = {}, { signal } = {}) {
  return data(client.get('/admin/company-join-requests/', { params, signal }))
}

export function decideAdminCompanyJoinRequest(publicId, decision) {
  return data(client.post(`/admin/company-join-requests/${publicId}/${decision}/`))
}

export function assignAdminCompanyOwner(publicId, { recruiter, reason }) {
  return data(client.post(`/admin/companies/${publicId}/assign-owner/`, { recruiter, reason }))
}

export function getAdminCompanyContentChanges(params = {}, { signal } = {}) {
  return data(client.get('/admin/company-content-changes/', { params, signal }))
}

export function markAdminCompanyContentChangesReviewed(publicIds) {
  return data(client.post('/admin/company-content-changes/mark-reviewed/', { public_ids: publicIds }))
}

export function revertAdminCompanyContentChange(publicId, { reason, requireReview = false }) {
  return data(client.post(`/admin/company-content-changes/${publicId}/revert/`, {
    reason,
    require_review: requireReview,
  }))
}

export function setAdminCompanyContentReview(publicId, { action, reason }) {
  return data(client.post(`/admin/companies/${publicId}/content-review/`, { action, reason }))
}
