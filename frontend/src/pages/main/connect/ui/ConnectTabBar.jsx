import { m } from '@/shared/config/i18n'
import { CountBadge } from '@/shared/ui/core'
import { CONNECT_TABS } from './connect-tabs'

/**
 * Thanh tab nổi ở đáy ProCV Connect trên điện thoại. `badges`: số theo tab (Tin nhắn,
 * Thông báo); `dots`: chấm đỏ không số (Tài khoản cần xác thực email).
 */
export default function ConnectTabBar({ active, onChange, badges = {}, dots = {} }) {
  return (
    <nav className="connect-tabbar" aria-label={m.connect_tabs_label()}>
      {CONNECT_TABS.map(({ key, icon: Icon, label, solid }) => {
        const current = key === active
        return (
          <button
            key={key}
            type="button"
            className="connect-tabbar__tab"
            aria-label={label()}
            aria-current={current ? 'page' : undefined}
            onClick={() => onChange(key)}
          >
            <span className="connect-tabbar__icon">
              <Icon aria-hidden fill={current && solid ? 'currentColor' : 'none'} strokeWidth={current ? 2.1 : 1.9} />
              <CountBadge count={badges[key]} className="connect-tabbar__count" aria-hidden />
              {!badges[key] && dots[key] && <span className="connect-tabbar__dot" aria-hidden />}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
