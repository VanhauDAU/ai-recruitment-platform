import api from '@/shared/api/client'

/** Ngân sách email 24 giờ qua, chuỗi 7 ngày theo trạng thái/loại và lỗi gần nhất (superuser). */
export async function getEmailDeliveryOverview({ signal } = {}) {
  const { data } = await api.get('/admin/site/email-deliveries/overview/', { signal })
  return data
}
