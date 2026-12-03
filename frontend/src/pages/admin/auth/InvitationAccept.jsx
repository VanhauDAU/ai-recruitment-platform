import { AcceptAdminInvitation } from '@/features/admin/account/accept-admin-invitation'
// Trang nằm trong AuthLayout chung (không qua AdminWorkspaceLayout) nên tự nạp utility của cổng quản trị.
import '@/shared/ui/theme/workspace-utilities.css'

export default function InvitationAccept() {
  return <AcceptAdminInvitation />
}
