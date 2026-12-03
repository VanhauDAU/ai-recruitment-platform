import api from '@/shared/api/client'

export async function listMyDataRequests() {
  const { data } = await api.get('/shared/privacy/requests/')
  return data
}

export async function submitDataRequest({ kind, note = '' }) {
  const { data } = await api.post('/shared/privacy/requests/', { kind, note })
  return data
}

export async function cancelDataRequest(publicId) {
  const { data } = await api.post(`/shared/privacy/requests/${publicId}/cancel/`)
  return data
}

export async function fetchDataExport(publicId) {
  const { data } = await api.get(`/shared/privacy/requests/${publicId}/export/`, {
    responseType: 'blob',
  })
  return data
}

export async function getAdminDataRequests(params = {}, config = {}) {
  const { data } = await api.get('/admin/privacy/requests/', { ...config, params })
  return data
}

export async function getAdminDataRequestSummary(config = {}) {
  const { data } = await api.get('/admin/privacy/requests/summary/', config)
  return data
}

export async function getAdminDataRequestDetail(publicId, config = {}) {
  const { data } = await api.get(`/admin/privacy/requests/${publicId}/`, config)
  return data
}

export async function completeAdminDataRequest(publicId, note = '') {
  const { data } = await api.post(`/admin/privacy/requests/${publicId}/complete/`, { note })
  return data
}

export async function rejectAdminDataRequest(publicId, note) {
  const { data } = await api.post(`/admin/privacy/requests/${publicId}/reject/`, { note })
  return data
}
