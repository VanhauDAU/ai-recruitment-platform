import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { Avatar } from '@/shared/ui/core'

// Ứng viên nhắn với công ty: công ty chưa có logo thì giữ chữ cái đầu, không dùng mascot người.
export default function CounterpartAvatar({ src, name, size, action, online = false, portal }) {
  const inner = (
    <span className="pc-avatar-presence">
      <Avatar src={src} name={name} size={size} fallback={portal === 'employer' ? 'mascot' : 'initials'} />
      {online && <span className="pc-presence-dot" aria-label={m.connect_presence_online()} />}
    </span>
  )
  if (action?.to) {
    return (
      <Link to={action.to} className="pc-avatar-action" aria-label={action.label} title={action.label}>
        {inner}
      </Link>
    )
  }
  if (action?.onClick) {
    return (
      <button
        type="button"
        className="pc-avatar-action"
        aria-label={action.label}
        title={action.label}
        onClick={action.onClick}
      >
        {inner}
      </button>
    )
  }
  return inner
}
