import { PasswordResetForm } from '@/features/common/account/auth'

export default function ResetPassword({ requestPath = '/quen-mat-khau' }) {
  return <div className="ds-native"><PasswordResetForm requestPath={requestPath} /></div>
}
