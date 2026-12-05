import { Settings2 } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { LinkButton } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { EmailDeliveryOverview } from '@/widgets/admin/email-delivery'

const EMAIL_SETTINGS_URL = adminPath('/cau-hinh?group=email')

export default function EmailDelivery() {
  return (
    <Page>
      <PageHeader
        title={m.admin_nav_email()}
        description={m.admin_email_description()}
        actions={(
          <LinkButton to={EMAIL_SETTINGS_URL} size="sm" icon={<Settings2 aria-hidden />}>
            {m.admin_email_settings_link()}
          </LinkButton>
        )}
      />
      <EmailDeliveryOverview />
    </Page>
  )
}
