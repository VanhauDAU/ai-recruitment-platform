import { m } from '@/shared/config/i18n'

const KIND_LABELS = {
  login_success: m.admin_security_kind_login_success,
  login_failed: m.admin_security_kind_login_failed,
  logout: m.admin_security_kind_logout,
  logout_all: m.admin_security_kind_logout_all,
  refresh_reuse: m.admin_security_kind_refresh_reuse,
  password_changed: m.admin_security_kind_password_changed,
  password_reset_requested: m.admin_security_kind_password_reset_requested,
  password_reset_completed: m.admin_security_kind_password_reset_completed,
  captcha_failed: m.admin_security_kind_captcha_failed,
  cf_access_denied: m.admin_security_kind_cf_access_denied,
  throttle_blocked: m.admin_security_kind_throttle_blocked,
  admin_permission_denied: m.admin_security_kind_admin_permission_denied,
}

const SEVERITY_LABELS = {
  info: m.admin_security_severity_info,
  low: m.admin_security_severity_low,
  medium: m.admin_security_severity_medium,
  high: m.admin_security_severity_high,
}

const PORTAL_LABELS = {
  candidate: m.admin_security_portal_candidate,
  employer: m.admin_security_portal_employer,
  admin: m.admin_security_portal_admin,
}

const REASON_LABELS = {
  unknown_account: m.admin_security_reason_unknown_account,
  bad_password: m.admin_security_reason_bad_password,
  inaccessible: m.admin_security_reason_inaccessible,
}

/** Mức độ → tông của Badge trong design system. */
export const SEVERITY_TONES = { info: 'neutral', low: 'info', medium: 'warning', high: 'danger' }

export const SECURITY_EVENT_KINDS = Object.keys(KIND_LABELS)

const labelOf = (labels, code) => labels[code]?.() ?? code ?? ''

export const securityEventKindLabel = (code) => labelOf(KIND_LABELS, code)
export const securityEventSeverityLabel = (code) => labelOf(SEVERITY_LABELS, code)
export const securityEventPortalLabel = (code) => (code ? labelOf(PORTAL_LABELS, code) : '')
export const securityEventReasonLabel = (code) => (code ? labelOf(REASON_LABELS, code) : '')
