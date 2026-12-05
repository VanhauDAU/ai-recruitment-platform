import { Link } from 'react-router'
import { Avatar } from '@/shared/ui/core'

export default function CounterpartAvatar({ src, name, size, action }) {
  const avatar = <Avatar src={src} name={name} size={size} />
  if (action?.to) {
    return (
      <Link to={action.to} className="pc-avatar-action" aria-label={action.label} title={action.label}>
        {avatar}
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
        {avatar}
      </button>
    )
  }
  return avatar
}
