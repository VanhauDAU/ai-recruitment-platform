import { LogoutOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons'
import { Avatar, Button, Tooltip } from 'antd'
import { Link } from 'react-router'
import { adminTierLabel } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'

/** Identity, account settings and sign-out on one row at the bottom of the admin sidebar. */
export default function AdminSidebarFooter({ user, logout, collapsed = false, onNavigate }) {
  const name = user?.full_name || user?.email || m.admin_default_name()
  const logoutButton = (
    <ConfirmAction
      title={m.admin_sidebar_logout()}
      description={m.admin_sidebar_logout_confirm()}
      confirmText={m.admin_sidebar_logout()}
      cancelText={m.admin_sidebar_stay()}
      danger
      onConfirm={logout}
    >
      <Button
        className="admin-sider-footer__logout"
        icon={<LogoutOutlined />}
        aria-label={m.admin_sidebar_logout()}
        title={m.admin_sidebar_logout()}
        type="text"
      />
    </ConfirmAction>
  )

  if (collapsed) {
    return (
      <div className="admin-sider-footer admin-sider-footer--collapsed">
        <Tooltip placement="right" title={`${name}, ${adminTierLabel(user?.admin_access)}`}>
          <Link to={adminPath('/tai-khoan-cua-toi')} aria-label={m.admin_nav_my_account()} className="admin-sider-footer__avatar-link">
            <Avatar size={34} src={user?.avatar_url || undefined} icon={<UserOutlined />} className="admin-user__avatar" />
          </Link>
        </Tooltip>
        {logoutButton}
      </div>
    )
  }

  return (
    <div className="admin-sider-footer">
      <div className="admin-sider-footer__identity">
        <Avatar size={34} src={user?.avatar_url || undefined} icon={<UserOutlined />} className="admin-user__avatar" />
        <div className="admin-sider-footer__meta">
          <strong title={name}>{name}</strong>
          <span>{adminTierLabel(user?.admin_access)}</span>
        </div>
        <Tooltip title={m.admin_nav_my_account()}>
          <Link
            to={adminPath('/tai-khoan-cua-toi')}
            className="admin-sider-footer__settings"
            aria-label={m.admin_nav_my_account()}
            onClick={onNavigate}
          >
            <SettingOutlined />
          </Link>
        </Tooltip>
        {logoutButton}
      </div>
    </div>
  )
}
