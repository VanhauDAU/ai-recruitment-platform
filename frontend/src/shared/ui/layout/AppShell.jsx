import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { MenuIcon, PanelLeftCloseIcon, PanelLeftOpenIcon, XIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Button, IconButton } from '@/shared/ui/core'
import { ShellContext } from './shell-context'
import './shell.css'

function readCollapsed(key) {
  try {
    return window.localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

/**
 * Khung workspace (NTD, sau này admin): `brand` (logo), `brandCompact` (logo thu gọn khi sidebar
 * thu gọn và trên thanh trên mobile; mặc định là `brand`), `sidebarHeader` (dưới logo, vd. tài
 * khoản), `nav` (NavMenu), `sidebarFooter`, `topbar` (nút bên phải thanh trên), `topbarStart`,
 * `banner` (dải thông báo trên nội dung). `tone="dark"` cho sidebar và thanh trên nền tối.
 * Trạng thái thu gọn sidebar lưu theo `storageKey`; drawer trên màn hẹp tự đóng khi đổi trang.
 */
export default function AppShell({ brand, brandCompact = brand, sidebarHeader, nav, sidebarFooter, topbar, topbarStart, banner, tone = 'light', storageKey = 'ds-shell-collapsed', children, ...props }) {
  const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey))
  const [drawer, setDrawer] = useState(false)
  const { pathname } = useLocation()
  const [drawerPath, setDrawerPath] = useState(pathname)
  // Đổi trang thì đóng drawer (cập nhật trong render, không cần effect).
  if (drawerPath !== pathname) {
    setDrawerPath(pathname)
    if (drawer) setDrawer(false)
  }
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, collapsed ? '1' : '0')
    } catch {
      // Trình duyệt chặn lưu trữ: chỉ không nhớ được lựa chọn.
    }
  }, [collapsed, storageKey])

  const sidebar = (rail) => (
    <ShellContext value={{ collapsed: rail, closeDrawer: () => setDrawer(false) }}>
      {sidebarHeader && <div className="ds-shell__header">{sidebarHeader}</div>}
      <nav aria-label={m.ui_section_navigation()} className="ds-shell__nav">{nav}</nav>
      {sidebarFooter && <div className="ds-shell__footer">{sidebarFooter}</div>}
    </ShellContext>
  )

  return (
    <div className={tone === 'dark' ? 'ds-shell ds-shell--dark' : 'ds-shell'} data-collapsed={collapsed} {...props}>
      <aside className="ds-shell__sidebar" data-testid="workspace-sidebar">
        <div className="ds-shell__brand">{collapsed ? brandCompact : brand}</div>
        {sidebar(collapsed)}
        <div className="ds-shell__footer">
          <Button
            variant="ghost"
            size="sm"
            className="ds-shell__collapse"
            aria-pressed={collapsed}
            icon={collapsed ? <PanelLeftOpenIcon aria-hidden /> : <PanelLeftCloseIcon aria-hidden />}
            aria-label={collapsed ? m.ui_expand_navigation() : m.ui_collapse_navigation()}
            onClick={() => setCollapsed((current) => !current)}
          >
            {!collapsed && m.ui_collapse_navigation()}
          </Button>
        </div>
      </aside>
      <BaseDialog.Root open={drawer} onOpenChange={setDrawer}>
        <BaseDialog.Portal>
          <BaseDialog.Backdrop className="ds-backdrop" />
          <BaseDialog.Popup className={tone === 'dark' ? 'ds-shell-drawer ds-shell-drawer--dark' : 'ds-shell-drawer'} aria-label={m.ui_section_navigation()}>
            <div className="ds-shell__brand">
              {brand}
              <BaseDialog.Close render={<IconButton label={m.ui_close_navigation()} />}><XIcon aria-hidden /></BaseDialog.Close>
            </div>
            {sidebar(false)}
          </BaseDialog.Popup>
        </BaseDialog.Portal>
      </BaseDialog.Root>
      <div className="ds-shell__main">
        <header className="ds-shell__topbar" data-testid="workspace-topbar">
          <div className="ds-shell__topbar-start">
            <IconButton label={m.ui_open_navigation()} className="ds-shell__mobile-only" onClick={() => setDrawer(true)}>
              <MenuIcon aria-hidden />
            </IconButton>
            <span className="ds-shell__mobile-only">{brandCompact}</span>
            {topbarStart}
          </div>
          <div className="ds-shell__topbar-end">{topbar}</div>
        </header>
        {banner}
        <main id="main-content" className="ds-shell__content" data-testid="workspace-content">{children}</main>
      </div>
    </div>
  )
}
