import { Avatar } from '@/shared/ui/core'

/**
 * Ứng viên trong một dòng danh sách: avatar, tên và dòng phụ (email, tin ứng tuyển…).
 * `title` có thể là liên kết/nút do nơi dùng truyền vào.
 */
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
