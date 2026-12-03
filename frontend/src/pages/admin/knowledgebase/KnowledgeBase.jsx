import { PlusIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { LinkButton } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminKnowledgeBaseManagement } from '@/widgets/admin/knowledgebase-management'

export default function AdminKnowledgeBase() {
  return (
    <Page>
      <PageHeader
        title={m.admin_nav_knowledgebase()}
        actions={(
          <LinkButton variant="primary" icon={<PlusIcon aria-hidden />} to={adminPath('/tro-giup/tao-moi')}>
            {m.admin_kb_create()}
          </LinkButton>
        )}
      />
      <AdminKnowledgeBaseManagement />
    </Page>
  )
}
