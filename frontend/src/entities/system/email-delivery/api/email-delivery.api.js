import api from '@/shared/api/client'

export async function getEmailDeliveryOverview({ signal } = {}) {
  const { data } = await api.get('/admin/site/email-deliveries/overview/', { signal })
  return data
}
