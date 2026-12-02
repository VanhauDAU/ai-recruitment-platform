import { m } from '@/shared/config/i18n'

const RULE_LABELS = {
  brute_force_account: m.admin_alerts_rule_brute_force_account,
  credential_stuffing: m.admin_alerts_rule_credential_stuffing,
  password_spraying: m.admin_alerts_rule_password_spraying,
  refresh_token_reuse: m.admin_alerts_rule_refresh_token_reuse,
  admin_new_location: m.admin_alerts_rule_admin_new_location,
  admin_probing: m.admin_alerts_rule_admin_probing,
  throttle_abuse: m.admin_alerts_rule_throttle_abuse,
  mfa_brute_force: m.admin_alerts_rule_mfa_brute_force,
  pii_mass_access: m.admin_alerts_rule_pii_mass_access,
  upload_malware: m.admin_alerts_rule_upload_malware,
}

const STATUS_LABELS = {
  open: m.admin_alerts_status_open,
  acknowledged: m.admin_alerts_status_acknowledged,
  resolved: m.admin_alerts_status_resolved,
  false_positive: m.admin_alerts_status_false_positive,
}

const SEVERITY_LABELS = {
  low: m.admin_security_severity_low,
  medium: m.admin_security_severity_medium,
  high: m.admin_security_severity_high,
  critical: m.admin_alerts_severity_critical,
}

export const ALERT_SEVERITY_TONES = { low: 'info', medium: 'warning', high: 'danger', critical: 'danger' }
export const ALERT_STATUS_TONES = { open: 'danger', acknowledged: 'warning', resolved: 'success', false_positive: 'neutral' }

/** Thao tác hợp lệ theo trạng thái, khớp `ALERT_TRANSITIONS` ở backend. */
export const ALERT_ACTIONS = {
  open: ['acknowledge', 'resolve', 'false_positive'],
  acknowledged: ['resolve', 'false_positive'],
  resolved: ['reopen'],
  false_positive: ['reopen'],
}

const label = (labels, code) => labels[code]?.() ?? code ?? ''
export const securityAlertRuleLabel = (code) => label(RULE_LABELS, code)
export const securityAlertStatusLabel = (code) => label(STATUS_LABELS, code)
export const securityAlertSeverityLabel = (code) => label(SEVERITY_LABELS, code)
