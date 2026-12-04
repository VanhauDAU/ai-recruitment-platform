import api from '@/shared/api/client'
import { getCurrentPortal } from '@/shared/config/portals'
import { clearCurrentPortalSession, setTokens } from '@/shared/api/token-store'

export async function register({ email, password, role, full_name, captcha_token, portal }) {
  const { data } = await api.post('/auth/register/', { email, password, role, full_name, captcha_token })
  // Backend trả access trong body và đặt refresh bằng HttpOnly cookie.
  if (data.access) {
    setTokens({ access: data.access }, portal || getCurrentPortal())
  }
  return data
}

export async function registerEmployer(payload) {
  const { data } = await api.post('/employer/register/', payload)
  if (data.access) {
    setTokens({ access: data.access }, 'employer')
  }
  return data
}

export async function checkRegistrationEmail(email, { signal, role } = {}) {
  const { data } = await api.post(
    '/auth/register/email-availability/',
    { email, ...(role && { role }) },
    { signal },
  )
  return data.available === true
}

export async function sendVerificationEmail() {
  const { data } = await api.post('/auth/verify/send/')
  return data
}

export async function confirmVerification(token) {
  const { data } = await api.post('/auth/verify/confirm/', { token })
  return data
}

export async function changeEmail(email, currentPassword) {
  const { data } = await api.post('/auth/change-email/', {
    email,
    ...(currentPassword ? { current_password: currentPassword } : {}),
  })
  return data
}

export async function requestPasswordReset({ email, captcha_token, portal = getCurrentPortal() }) {
  const { data } = await api.post('/auth/password-reset/', { email, captcha_token, portal })
  return data
}

export async function validatePasswordResetToken(token, { portal } = {}) {
  const { data } = await api.get('/auth/password-reset/validate/', {
    params: { token, ...(portal && { portal }) },
  })
  return data
}

export async function confirmPasswordReset({ token, password, portal }) {
  const { data } = await api.post('/auth/password-reset/confirm/', {
    token,
    password,
    ...(portal && { portal }),
  })
  return data
}

export async function login({ email, password, captcha_token, portal }) {
  const { data } = await api.post('/auth/login/', { email, password, captcha_token, ...(portal && { portal }) })
  if (data.access) {
    setTokens({ access: data.access }, portal || getCurrentPortal())
  }
  return data
}

// URL bắt đầu luồng OAuth (backend -> provider). `mode: 'popup'` + `nonce`: trang
// callback phát kết quả về cửa sổ gốc thay vì tự đăng nhập (xem model/oauth-popup).
export function oauthStartUrl(provider, { portal = 'main', next = '', mode, nonce } = {}) {
  const params = new URLSearchParams({ portal })
  if (next) params.set('next', next)
  if (mode) params.set('mode', mode)
  if (nonce) params.set('nonce', nonce)
  return `${api.defaults.baseURL}/auth/oauth/${provider}/start/?${params}`
}

// Đổi one_time_code lấy access + user; refresh được đặt bằng HttpOnly cookie.
export async function completeOAuth(code, portal) {
  const { data } = await api.post('/auth/oauth/complete/', { code })
  if (data.access) {
    setTokens({ access: data.access }, portal || getCurrentPortal())
  }
  return data
}

export function logout() {
  clearCurrentPortalSession()
}
