import { passwordError, passwordValidationRule } from '@/entities/account/account'

// Tương thích cho trang đăng ký ứng viên (pages/main/auth/Register.jsx) còn dùng form antd.
// Quy tắc nằm ở entities/account/account; xóa file này khi trang đó chuyển sang react-hook-form.
export { PasswordRequirements } from '@/entities/account/account'
export { passwordValidationRule }

export function getPasswordRequirements(password = '') {
  return { valid: Boolean(password) && !passwordError(password) }
}
