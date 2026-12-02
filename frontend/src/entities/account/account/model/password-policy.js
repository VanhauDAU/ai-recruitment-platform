import { m } from '@/shared/config/i18n'

// Quy tắc mật khẩu khớp backend. Tài khoản ứng viên/quản trị dùng `default`; NTD thêm ký tự
// đặc biệt. `error` là thông báo khi quy tắc đó chưa đạt.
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

/** Từng quy tắc của chính sách kèm trạng thái đạt với mật khẩu đang gõ. */
export function passwordChecks(password = '', policy = 'default') {
  return POLICIES[policy].map((key) => ({ key, label: RULES[key].label(), passed: RULES[key].test(password) }))
}

/** Thông báo của quy tắc đầu tiên chưa đạt; mật khẩu trống hoặc hợp lệ trả `undefined`. */
export function passwordError(password, policy = 'default') {
  if (!password) return undefined
  const failed = POLICIES[policy].find((key) => !RULES[key].test(password))
  return failed ? RULES[failed].error() : undefined
}

/** Rule `validate` cho react-hook-form. */
export function validatePassword(policy = 'default') {
  return (value) => passwordError(value, policy) ?? true
}

// Validator dạng Promise cho form antd còn lại ở trang đăng ký ứng viên (pages/main/auth).
export function passwordValidationRule(_, value) {
  const error = passwordError(value)
  return error ? Promise.reject(new Error(error)) : Promise.resolve()
}
