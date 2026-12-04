import { Avatar } from '@/shared/ui/core'

export default function CandidateCell({ name, avatarUrl, title, meta, size = 'md' }) {
  return (
    <span className="ds-cell">
      <Avatar src={avatarUrl} name={name} size={size} />
      <span className="ds-cell__text">
        <span className="ds-cell__title">{title ?? name}</span>
        {meta && <span className="ds-cell__meta">{meta}</span>}
      </span>
    </span>
  )
}
