import api from '@/shared/api/client'

const BASE = '/employer/integrations/google/'

export async function getGoogleConnection() {
  const { data } = await api.get(BASE)
  return data
}

export async function startGoogleConnect() {
  const { data } = await api.post(`${BASE}authorize/`)
  return data.url
}

export async function disconnectGoogle() {
  await api.delete(BASE)
}

export async function createMeetLink() {
  const { data } = await api.post(`${BASE}meet-links/`)
  return data.meeting_url
}

export const isGoogleReconnectError = (error) => error?.response?.data?.code === 'google_reconnect_required'
