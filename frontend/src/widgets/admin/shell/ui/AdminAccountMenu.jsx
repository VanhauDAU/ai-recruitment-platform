import { HistoryIcon, LogOutIcon, ShieldCheckIcon, UserIcon } from 'lucide-react'
import { adminTierLabel } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Avatar, Menu } from '@/shared/ui/core'
import './admin-shell.css'

/** Ảnh đại diện trên thanh trên: hồ sơ, bảo mật, nhật ký của chính mình và đăng xuất (có xác nhận). */
export default function AdminAccountMenu({ user, onLogout }) {
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const name = user?.full_name || user?.email || m.admin_default_name()
  const confirmLogout = () => requestConfirmation({
    title: m.admin_sidebar_logout(),
    description: m.admin_sidebar_logout_confirm(),
    confirmText: m.admin_sidebar_logout(),
    cancelText: m.admin_sidebar_stay(),
    danger: true,
    onConfirm: onLogout,
  })

  return (
    <>
      <Menu
        width={260}
        trigger={(
          <button type="button" className="admin-account" aria-label={m.admin_topbar_account_menu()}>
            <Avatar src={user?.avatar_url} name={name} size="sm" />
            <span className="admin-account__text">
              <strong>{name}</strong>
              <span>{adminTierLabel(user?.admin_access)}</span>
            </span>
          </button>
        )}
        items={[
          {
            key: 'who',
            type: 'group',
            label: user?.email || name,
            items: [
              { key: 'profile', label: m.admin_topbar_my_profile(), icon: <UserIcon aria-hidden />, to: adminPath('/tai-khoan-cua-toi') },
              { key: 'security', label: m.admin_topbar_security_sessions(), icon: <ShieldCheckIcon aria-hidden />, to: adminPath('/tai-khoan-cua-toi?tab=security') },
              { key: 'activity', label: m.admin_topbar_activity(), icon: <HistoryIcon aria-hidden />, to: adminPath('/tai-khoan-cua-toi?tab=activity') },
            ],
          },
          { type: 'separator' },
          { key: 'logout', label: m.admin_sidebar_logout(), icon: <LogOutIcon aria-hidden />, danger: true, onSelect: confirmLogout },
        ]}
      />
      {confirmationModal}
    </>
  )
}
