import { CircleCheckIcon, EyeOffIcon, Undo2Icon } from 'lucide-react'
import { adminPath } from '@/shared/config/portals'

export const STATUS_OPTIONS = [
  ['draft', 'Nháp'],
  ['published', 'Đã xuất bản'],
  ['published_with_draft', 'Có bản sửa nháp'],
  ['archived', 'Đã gỡ'],
].map(([value, label]) => ({ value, label }))

export const POST_STATUS_ACTIONS = [
  {
    action: 'publish',
    label: 'Xuất bản',
    targetLabel: 'Đã xuất bản',
    description: 'Hiển thị bản nháp (hoặc bản sửa) cho ứng viên ngay.',
    confirmTitle: 'Xuất bản bài viết?',
    confirmText: 'Xuất bản',
    successPrefix: 'Đã xuất bản',
    Icon: CircleCheckIcon,
  },
  {
    action: 'archive',
    label: 'Ẩn bài viết',
    targetLabel: 'Đã gỡ',
    description: 'Ẩn bài khỏi phía ứng viên nhưng vẫn giữ trong quản trị.',
    confirmTitle: 'Ẩn bài viết?',
    confirmText: 'Ẩn bài viết',
    successPrefix: 'Đã ẩn',
    Icon: EyeOffIcon,
    noteRequired: true,
    danger: true,
  },
  {
    action: 'restore',
    label: 'Khôi phục',
    targetLabel: 'Nháp',
    description: 'Khôi phục bài đã ẩn về nháp để chỉnh sửa.',
    confirmTitle: 'Khôi phục bài viết về nháp?',
    confirmText: 'Khôi phục',
    successPrefix: 'Đã khôi phục',
    Icon: Undo2Icon,
  },
]

export const PUBLIC_EDITORIAL_STATES = new Set(['published', 'published_with_draft'])

/** Thao tác trạng thái mà mọi bài trong nhóm đều được phép (đổi hàng loạt cần chung một thao tác). */
export function commonStatusActions(posts) {
  if (!posts.length) return []
  return POST_STATUS_ACTIONS.filter((item) => posts.every((post) => post.allowed_actions?.includes(item.action)))
}

export const editPath = (post) => adminPath(`/blog/${post.public_id}/chinh-sua`)
