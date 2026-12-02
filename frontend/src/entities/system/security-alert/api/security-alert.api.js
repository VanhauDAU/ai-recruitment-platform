import client from '@/shared/api/client'

const compact = (params) => Object.fromEntries(
  Object.entries(params).filter(([, value]) => value !== '' && value != null),
)

export async function getSecurityAlerts({ signal, ...params } = {}) {
  const { data } = await client.get('/admin/security/alerts/', { params: compact(params), signal })
  return data
}

export async function getSecurityAlert(id, { signal } = {}) {
  const { data } = await client.get(`/admin/security/alerts/${id}/`, { signal })
  return data
}

export async function getSecurityAlertSummary({ signal } = {}) {
  const { data } = await client.get('/admin/security/alerts/summary/', { signal })
  return data
}

/** `action`: acknowledge | resolve | false_positive | reopen | escalate. */
export async function actOnSecurityAlert(id, action, note = '') {
  const { data } = await client.post(`/admin/security/alerts/${id}/actions/`, { action, note })
  return data
}

export async function getIpRules({ signal, action } = {}) {
  const { data } = await client.get('/admin/security/ip-rules/', { params: compact({ action }), signal })
  return data
}

export async function createIpRule(payload) {
  const { data } = await client.post('/admin/security/ip-rules/', payload)
  return data
}

export async function deleteIpRule(id) {
  await client.delete(`/admin/security/ip-rules/${id}/`)
}

export async function getPermissionMatrix({ signal } = {}) {
  const { data } = await client.get('/admin/security/permission-matrix/', { signal })
  return data
}

export async function getAdminSessions({ signal, ...params } = {}) {
  const { data } = await client.get('/admin/security/sessions/', { params: compact(params), signal })
  return data
}

export async function getAdminSessionSummary({ signal } = {}) {
  const { data } = await client.get('/admin/security/sessions/summary/', { signal })
  return data
}

/** `{ session_ids }` hoặc `{ ip }`. */
export async function revokeAdminSessions(payload) {
  const { data } = await client.post('/admin/security/sessions/revoke/', payload)
  return data
}

export async function revokePortalSessions(portal, reason) {
  const { data } = await client.post('/admin/security/sessions/revoke-portal/', { portal, reason })
  return data
}

export async function getSecurityOverview({ signal } = {}) {
  const { data } = await client.get('/admin/security/overview/', { signal })
  return data
}

export async function getPiiAccess({ signal, ...params } = {}) {
  const { data } = await client.get('/admin/security/pii-access/', { params: compact(params), signal })
  return data
}
