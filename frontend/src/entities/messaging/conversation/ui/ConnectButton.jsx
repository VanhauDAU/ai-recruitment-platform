import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { CountBadge } from '@/shared/ui/core'
import LineIcon from '@/shared/ui/icons/LineIcon'
import './connect-button.css'

/**
 * Nút thương hiệu "ProCV Connect" kèm số hội thoại có tin mới, dùng chung cho header ứng viên
 * và thanh trên NTD. Chữ hiện sẵn nên không cần Tooltip; dưới 640px chỉ còn icon.
 * `tone="brand"`: theo màu thương hiệu hệ thống thay cho gradient xanh của thanh trên NTD.
 * `target`: tab mở hộp thư (NTD dùng `connectTarget`).
 */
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
