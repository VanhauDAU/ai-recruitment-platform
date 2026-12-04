import client from '@/shared/api/client'

export async function getSecurityEvents({ signal, ...filters } = {}) {
  const params = {}
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value != null) params[key] = value
  })
  const response = await client.get('/admin/security/events/', { params, signal })
  return response.data
}
