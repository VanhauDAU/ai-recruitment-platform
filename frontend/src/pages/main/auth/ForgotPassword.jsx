import { PasswordResetRequestForm } from '@/features/common/account/auth'

export default function ForgotPassword({ loginPath = '/dang-nhap' }) {
  return <PasswordResetRequestForm loginPath={loginPath} />
}
