import { ClipboardListIcon, FileTextIcon, GaugeIcon, NetworkIcon, PaletteIcon } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { Tabs } from '@/shared/ui/core'

const TABS = [
  { to: '/cv/tong-quan', label: m.admin_cv_tab_overview, Icon: GaugeIcon },
  { to: '/cv/mau-cv', label: m.admin_nav_cv_templates, Icon: FileTextIcon },
  { to: '/cv/vi-tri', label: m.admin_cv_tab_positions, Icon: NetworkIcon },
  { to: '/cv/thu-vien', label: m.admin_cv_tab_library, Icon: PaletteIcon },
  { to: '/cv/cv-nguoi-dung', label: m.admin_cv_tab_user_cvs, Icon: ClipboardListIcon },
]

/** Thanh tab theo route của mọi trang Quản lý CV: mỗi tab là một trang, trang chi tiết sáng tab cha. */
export default function AdminCvTabs() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const active = TABS.find((tab) => pathname.startsWith(adminPath(tab.to)))
  return (
    <Tabs
      ariaLabel={m.admin_cv_tabs_aria()}
      value={active?.to ?? null}
      onChange={(to) => navigate(adminPath(to))}
      items={TABS.map(({ to, label, Icon }) => ({ value: to, label: label(), icon: <Icon aria-hidden /> }))}
    />
  )
}
