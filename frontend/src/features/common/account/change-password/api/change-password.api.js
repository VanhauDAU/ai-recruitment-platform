import api from '@/shared/api/client'

export async function getPasswordSetupRequirements() {
  const { data } = await api.get('/auth/password/')
  return data
}

// Refresh token được gửi tự động bằng HttpOnly cookie; JavaScript không đọc nó.
export async function changeCurrentPassword(payload) {
  const { data } = await api.post('/auth/password/', payload)
  return data
}

export async function sendPasswordSetupCode() {
  const { data } = await api.post('/auth/password/setup-code/')
  return data
}
