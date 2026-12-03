import { PlusIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { BlogContentManagement } from '@/features/admin/content/manage-blog-content'
import { BlogTagManagement } from '@/features/admin/content/manage-blog-tags'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { Button } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'

export default function AdminBlogManagement() {
  const navigate = useNavigate()
  return (
    <Page>
      <PageHeader
        title={m.admin_nav_blog()}
        actions={(
          <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => navigate(adminPath('/blog/tao-moi'))}>
            {m.admin_blog_create()}
          </Button>
        )}
      />
      <BlogContentManagement tagPanel={<BlogTagManagement />} />
    </Page>
  )
}
