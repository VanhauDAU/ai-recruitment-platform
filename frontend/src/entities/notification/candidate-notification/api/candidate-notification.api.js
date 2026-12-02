import api from '@/shared/api/client'

// `scope: 'connect'`: chỉ thông báo của ProCV Connect (lịch phỏng vấn); bỏ trống là tất cả.
const scoped = (scope) => (scope ? { scope } : {})

export async function getCandidateNotifications(page = 1, scope) {
  const { data } = await api.get('/candidate/notifications/', { params: { page, ...scoped(scope) } })
  return data
}

export async function getCandidateNotificationUnreadCount(scope) {
  const { data } = await api.get('/candidate/notifications/unread-count/', { params: scoped(scope) })
  return data
}

export async function markCandidateNotificationRead(publicId) {
  const { data } = await api.post(`/candidate/notifications/${publicId}/read/`)
  return data
}

export async function markAllCandidateNotificationsRead(scope) {
  const { data } = await api.post('/candidate/notifications/read-all/', null, { params: scoped(scope) })
  return data
}
