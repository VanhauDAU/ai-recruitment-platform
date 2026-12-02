import api from '@/shared/api/client'
import { setTokens } from '@/shared/api/token-store'

// Tạo tài khoản NTD kèm hồ sơ; access token lưu cho cổng NTD, refresh nằm ở cookie HttpOnly.
export async function registerEmployer(payload) {
  const { data } = await api.post('/employer/register/', payload)
  if (data.access) setTokens({ access: data.access }, 'employer')
  return data
}

// Email còn trống ở cổng NTD (tài khoản tách theo cổng nên cùng email vẫn dùng được ở cổng khác).
export async function isEmployerEmailAvailable(email) {
  const { data } = await api.post('/auth/register/email-availability/', { email, role: 'employer' })
  return data.available === true
}
