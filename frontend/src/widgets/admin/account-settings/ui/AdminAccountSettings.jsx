import { HistoryIcon, ShieldCheckIcon, UserIcon } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Tabs } from '@/shared/ui/core'
import AdminActivityPanel from './AdminActivityPanel'
import AdminProfilePanel from './AdminProfilePanel'
import AdminSecurityPanel from './AdminSecurityPanel'

const TABS = [
  { value: 'profile', label: 'Hồ sơ', icon: <UserIcon aria-hidden />, Content: AdminProfilePanel },
  { value: 'security', label: 'Bảo mật', icon: <ShieldCheckIcon aria-hidden />, Content: AdminSecurityPanel },
  { value: 'activity', label: 'Nhật ký hoạt động', icon: <HistoryIcon aria-hidden />, Content: AdminActivityPanel },
]
const DEFAULT_TAB = TABS[0].value

/**
 * Hồ sơ, bảo mật và nhật ký của quản trị viên đang đăng nhập. Tab nằm trên `?tab=` để menu
 * tài khoản link thẳng tới (`?tab=security`, `?tab=activity`); tab lạ rơi về hồ sơ.
 */
export default function AdminAccountSettings() {
  const [searchParams, setSearchParams] = useSearchParams()
  const requested = searchParams.get('tab')
  const active = TABS.some((tab) => tab.value === requested) ? requested : DEFAULT_TAB

  return (
    <Tabs
      ariaLabel="Các mục tài khoản"
      value={active}
      onChange={(tab) => setSearchParams(tab === DEFAULT_TAB ? {} : { tab }, { replace: true })}
      items={TABS.map(({ Content, ...tab }) => ({ ...tab, content: <Content /> }))}
    />
  )
}
