import { ChevronDownIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button, Menu } from '@/shared/ui/core'
import { commonStatusActions } from '../model/post-status'

/** Menu đổi trạng thái cho một bài hoặc các bài đang chọn; chỉ liệt kê thao tác mọi bài đều được phép. */
export default function PostActionMenu({ posts, onAction, label, ariaLabel, size = 'sm' }) {
  const actions = commonStatusActions(posts)
  if (!actions.length) return posts.length > 1 ? <Button size={size} disabled>{m.admin_blog_status_none_common()}</Button> : null
  return (
    <Menu
      trigger={<Button size={size} iconRight={<ChevronDownIcon aria-hidden />} aria-label={ariaLabel}>{label}</Button>}
      items={actions.map(({ action, label: itemLabel, Icon, danger }) => ({
        key: action,
        label: itemLabel,
        icon: <Icon aria-hidden />,
        danger,
        onSelect: () => onAction(posts, action),
      }))}
    />
  )
}
