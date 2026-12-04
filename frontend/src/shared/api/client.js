import axios from 'axios'
import {
  clearTokens,
  getAccessToken,
  notifyPermissionDenied,
  notifySessionExpired,
  setTokens,
} from './token-store'
import { getLocale } from '@/shared/config/i18n'
import { getCurrentPortal } from '@/shared/config/portals'
import { notifyMaintenance } from './maintenance-events'
import { requestStepUp, STEP_UP_ERROR_CODE } from './step-up'

const baseURL = (() => {
  const fromEnv = import.meta.env.VITE_API_BASE_URL
  if (fromEnv) return fromEnv
  if (import.meta.env.PROD) {
    throw new Error('VITE_API_BASE_URL là bắt buộc ở build production')
  }
  return 'http://localhost:8000/api'
})()

const client = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Accept-Language': getLocale() },
})

client.interceptors.request.use((config) => {
  const token = getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let refreshPromise = null

function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(
        `${baseURL}/auth/refresh/`,
        { portal: getCurrentPortal() },
        {
          withCredentials: true,
          headers: { 'Accept-Language': getLocale(), 'X-Auth-Portal': getCurrentPortal() },
        },
      )
      .then(({ data }) => {
        setTokens({ access: data.access })
        return data.access
      })
      .finally(() => { refreshPromise = null })
  }
  return refreshPromise
}

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    const url = originalRequest?.url || ''
    const isAuthEndpoint = url.includes('/auth/login') || url.includes('/auth/refresh')

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true
      try {
        const access = await refreshAccessToken()
        originalRequest.headers.Authorization = `Bearer ${access}`
        return client(originalRequest)
      } catch {
        clearTokens()
        notifySessionExpired()
      }
    }
    if (
      error.response?.status === 403
      && error.response?.data?.code === STEP_UP_ERROR_CODE
      && originalRequest
      && !originalRequest._stepUp
    ) {
      originalRequest._stepUp = true
      if (await requestStepUp()) return client(originalRequest)
    }
    if (
      error.response?.status === 403
      && error.response?.data?.code === 'admin_permission_denied'
    ) {
      notifyPermissionDenied()
    }
    if (error.response?.status === 503 && error.response?.data?.code === 'maintenance') {
      notifyMaintenance(error.response.data.detail || '')
    }
    return Promise.reject(error)
  },
)

export default client
