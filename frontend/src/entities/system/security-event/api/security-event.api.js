import client from '@/shared/api/client'

/** Sự kiện bảo mật toàn hệ thống (superuser). Bỏ tham số rỗng để URL cache gọn. */
export async function getSecurityEvents({ signal, ...filters } = {}) {
  const params = {}
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value != null) params[key] = value
  })
  const response = await client.get('/admin/security/events/', { params, signal })
  return response.data
}
