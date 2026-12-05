import api from '@/shared/api/client'

export const connectionRequestKeys = {
  list: (params) => ['candidate-search', 'invitations', params],
}

export async function getConnectionInvitations(params) {
  const { data } = await api.get('/employer/connection-invitations/', { params })
  return data
}
