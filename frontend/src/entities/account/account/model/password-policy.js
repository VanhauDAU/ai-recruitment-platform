import { m } from '@/shared/config/i18n'

const RULES = {
  length: {
    test: (value) => value.length >= 8 && value.length <= 25,
    label: () => m.account_password_check_length(),
    error: () => m.account_password_error_length(),
  },
  letterCase: {
    test: (value) => /[a-z]/.test(value) && /[A-Z]/.test(value),
    label: () => m.account_password_check_case(),
    error: () => m.account_auth_error_case(),
  },
  number: {
    test: (value) => /\d/.test(value),
    label: () => m.account_password_check_digit(),
    error: () => m.account_auth_error_digit(),
  },
  special: {
    test: (value) => /[^A-Za-z0-9]/.test(value),
    label: () => m.account_auth_req_special(),
    error: () => m.account_auth_error_special(),
  },
}

const POLICIES = {
  default: ['length', 'letterCase', 'number'],
  employer: ['length', 'letterCase', 'number', 'special'],
}

export function passwordChecks(password = '', policy = 'default') {
  return POLICIES[policy].map((key) => ({ key, label: RULES[key].label(), passed: RULES[key].test(password) }))
}

export function passwordError(password, policy = 'default') {
  if (!password) return undefined
  const failed = POLICIES[policy].find((key) => !RULES[key].test(password))
  return failed ? RULES[failed].error() : undefined
}

export function validatePassword(policy = 'default') {
  return (value) => passwordError(value, policy) ?? true
}
