import client from '@/shared/api/client'
import { setTokens } from '@/shared/api/token-store'

export async function startAdminMfaEnrollment(mfaToken) {
  const { data } = await client.post('/auth/admin/mfa/setup/', { mfa_token: mfaToken })
  return data
}

/** Hoàn tất đăng nhập quản trị bằng mã TOTP/mã dự phòng; lưu access token của cổng admin. */
export async function verifyAdminMfa(mfaToken, code) {
  const { data } = await client.post('/auth/admin/mfa/verify/', { mfa_token: mfaToken, code })
  if (data.access) setTokens({ access: data.access }, 'admin')
  return data
}

export async function getAdminMfaStatus({ signal } = {}) {
  const { data } = await client.get('/auth/admin/mfa/', { signal })
  return data
}

export async function regenerateAdminBackupCodes(code) {
  const { data } = await client.post('/auth/admin/mfa/backup-codes/', { code })
  return data.backup_codes
}

export async function reauthenticateAdmin(code) {
  const { data } = await client.post('/auth/admin/mfa/reauth/', { code })
  return data
}

export async function resetAdminMfa(publicId, reason) {
  const { data } = await client.post(`/admin/accounts/${publicId}/mfa-reset/`, { reason })
  return data
}
