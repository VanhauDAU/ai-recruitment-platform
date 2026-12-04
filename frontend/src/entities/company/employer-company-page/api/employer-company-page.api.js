import api from '@/shared/api/client'

const PAGE_URL = '/employer/company/page/'

export async function getEmployerCompanyPage({ signal } = {}) {
  const { data } = await api.get(PAGE_URL, { signal })
  return data
}

export async function updateEmployerCompanyPageLayout(payload) {
  const { data } = await api.patch(`${PAGE_URL}layout/`, payload)
  return data
}

export async function submitEmployerCompanyPageContent(changes) {
  const { data } = await api.post(`${PAGE_URL}content/`, { changes })
  return data
}

export async function getEmployerPinnableJobs(q = '', { signal } = {}) {
  const { data } = await api.get(`${PAGE_URL}pinnable-jobs/`, { params: { q }, signal })
  return data.results || []
}

export async function getEmployerCompanyPageEditors({ signal } = {}) {
  const { data } = await api.get(`${PAGE_URL}editors/`, { signal })
  return data.results || []
}

export async function grantEmployerCompanyPageEditor(memberId) {
  const { data } = await api.post(`${PAGE_URL}editors/`, { member_id: memberId })
  return data
}

export async function revokeEmployerCompanyPageEditor(grantPublicId) {
  const { data } = await api.delete(`${PAGE_URL}editors/${encodeURIComponent(grantPublicId)}/`)
  return data
}
