import { m } from '@/shared/config/i18n'

export const PORTAL_OPTIONS = [
  { value: '', label: m.admin_sessions_all() },
  { value: 'candidate', label: m.admin_security_portal_candidate() },
  { value: 'employer', label: m.admin_security_portal_employer() },
  { value: 'admin', label: m.admin_security_portal_admin() },
]

const METHODS = {
  password: m.admin_sessions_method_password,
  mfa: m.admin_sessions_method_mfa,
  oauth: m.admin_sessions_method_oauth,
  registration: m.admin_sessions_method_registration,
}
export const authMethodLabel = (code) => METHODS[code]?.() ?? code
