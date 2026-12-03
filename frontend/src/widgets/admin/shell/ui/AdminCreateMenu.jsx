import { BookOpenIcon, FilePlusIcon, MegaphoneIcon, PlusIcon, UserPlusIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { Button, Menu } from '@/shared/ui/core'
import './admin-shell.css'

/** Nút "Tạo mới" trên thanh trên: lối tắt tới các màn tạo nội dung hay dùng. */
export default function AdminCreateMenu({ isSuperuser }) {
  return (
    <Menu
      trigger={(
        <Button variant="primary" size="sm" icon={<PlusIcon aria-hidden />} aria-label={m.admin_topbar_create()} className="admin-create">
          <span className="admin-create__label">{m.admin_topbar_create()}</span>
        </Button>
      )}
      items={[
        { key: 'blog', label: m.admin_topbar_new_blog(), icon: <FilePlusIcon aria-hidden />, to: adminPath('/blog/tao-moi') },
        { key: 'faq', label: m.admin_topbar_new_faq(), icon: <BookOpenIcon aria-hidden />, to: adminPath('/tro-giup/tao-moi') },
        { key: 'announcement', label: m.admin_topbar_announcement(), icon: <MegaphoneIcon aria-hidden />, to: adminPath('/thong-bao') },
        isSuperuser && {
          key: 'invite',
          label: m.admin_topbar_invite_admin(),
          icon: <UserPlusIcon aria-hidden />,
          to: adminPath('/bao-mat/kiem-soat-truy-cap?tab=invitations'),
        },
      ]}
    />
  )
}
