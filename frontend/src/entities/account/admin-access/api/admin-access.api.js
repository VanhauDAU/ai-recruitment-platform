import client from '@/shared/api/client'

const auditParams = ({ scope = 'mine', ...filters } = {}) => {
  const params = scope === 'all' ? { scope: 'all' } : {}
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value != null) params[key] = value
  })
  return params
}

// `scope: 'all'` chỉ dành cho superuser; mặc định chỉ trả log của chính mình.
export async function getAdminAuditLogs({ signal, ...filters } = {}) {
  const response = await client.get('/admin/audit-logs/', {
    params: { page: 1, ...auditParams(filters) },
    signal,
  })
  return response.data
}

/** CSV nhật ký theo đúng bộ lọc đang xem (superuser); chính lượt xuất cũng được ghi nhật ký. */
export async function downloadAdminAuditLogs(filters = {}) {
  const { page: _page, ...rest } = filters
  const response = await client.get('/admin/audit-logs/export/', {
    params: auditParams(rest),
    responseType: 'blob',
  })
  return response.data
}
