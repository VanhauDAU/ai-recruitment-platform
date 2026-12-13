import api from '@/shared/api/client'
import { getAccessToken, setTokens } from '@/shared/api/token-store'
import { getCurrentPortal } from '@/shared/config/portals'

export async function getCurrentSessionUser() {
  if (!getAccessToken()) {
    const portal = getCurrentPortal()
    const response = await api.post(
      '/auth/refresh/',
      { portal },
      {
        headers: {
          'X-Auth-Portal': portal,
          'X-Session-Probe': '1',
        },
      },
    )
    if (!response.data?.access) return null
    setTokens({ access: response.data.access }, portal)
  }
  const { data } = await api.get('/auth/me/')
  return data
}

export async function updateMessageSoundPreferences(changes) {
  const { data } = await api.patch('/auth/me/', changes)
  return data
}

// Backend đọc refresh token từ HttpOnly cookie của đúng portal.
export async function logoutCurrentPortal(portal = getCurrentPortal()) {
  await api.post('/auth/logout/', { portal }, { headers: { 'X-Auth-Portal': portal } })
}

export async function logoutAllDevices() {
  await api.post('/auth/logout-all/', {})
}
