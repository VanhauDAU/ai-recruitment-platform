import { PlusIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { LinkButton } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminCvTabs } from '@/widgets/admin/cv-nav'
import { AdminCvOverview } from '@/widgets/admin/cv-overview'

export default function AdminCvOverviewPage() {
  return (
    <Page>
      <PageHeader
        title={m.admin_cv_title()}
        actions={(
          <LinkButton variant="primary" to={adminPath('/cv/mau-cv?new=1')} icon={<PlusIcon aria-hidden />}>
            {m.admin_cv_create_template()}
          </LinkButton>
        )}
      />
      <AdminCvTabs />
      <AdminCvOverview />
    </Page>
  )
}
