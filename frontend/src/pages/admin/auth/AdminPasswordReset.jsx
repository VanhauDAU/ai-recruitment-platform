import { PasswordResetForm } from '@/features/common/account/auth'
import { adminPath } from '@/shared/config/portals'
// Trang nằm trong AuthLayout chung (không qua AdminWorkspaceLayout) nên tự nạp utility của cổng quản trị.
import '@/shared/ui/theme/workspace-utilities.css'

export default function AdminPasswordReset() {
  return (
    <PasswordResetForm
      portal="admin"
      requestPath={adminPath('/dang-nhap')}
      invalidActionLabel="Quay về đăng nhập"
    />
  )
}
