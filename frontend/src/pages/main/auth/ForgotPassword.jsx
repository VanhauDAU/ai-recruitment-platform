import { PasswordResetRequestForm } from '@/features/common/account/auth'

export default function ForgotPassword({ loginPath = '/dang-nhap' }) {
  return <div className="ds-native"><PasswordResetRequestForm loginPath={loginPath} /></div>
}
