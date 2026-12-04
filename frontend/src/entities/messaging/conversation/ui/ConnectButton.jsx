import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { CountBadge } from '@/shared/ui/core'
import LineIcon from '@/shared/ui/icons/LineIcon'
import './connect-button.css'

export default function ConnectButton({ to, target, unread = 0, tone }) {
  return (
    <Link
      to={to}
      target={target}
      className="procv-connect"
      data-tone={tone}
      aria-label={unread ? m.connect_open_inbox_unread({ count: unread }) : m.connect_open_inbox()}
    >
      <LineIcon name="messageCircle" className="procv-connect__icon" fill="currentColor" strokeWidth={1.5} />
      <span className="procv-connect__label" aria-hidden><strong>ProCV</strong> Connect</span>
      <CountBadge count={unread} className="procv-connect__count" aria-hidden />
    </Link>
  )
}
