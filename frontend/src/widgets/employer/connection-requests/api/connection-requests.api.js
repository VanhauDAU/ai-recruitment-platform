import api from '@/shared/api/client'

// Cùng tiền tố với khóa Tìm CV (`candidateSearchKeys.all()`): gửi lời mời mới ở Tìm CV làm
// mới luôn danh sách này.
export const connectionRequestKeys = {
  list: (params) => ['candidate-search', 'invitations', params],
}

/** Lời mời kết nối đã gửi từ Tìm CV: `{count, results}` (mã ẩn danh, tin, chiến dịch, trạng thái). */
export async function getConnectionInvitations(params) {
  const { data } = await api.get('/employer/connection-invitations/', { params })
  return data
}
