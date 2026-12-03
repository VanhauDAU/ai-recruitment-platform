import { adminTierLabel } from '@/entities/account/admin-account'
import { useSession } from '@/entities/account/session'
import { m } from '@/shared/config/i18n'
import { Badge } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import { AdminAccountSettings } from '@/widgets/admin/account-settings'

export default function AdminAccountSettingsPage() {
  const { user } = useSession()
  const superuser = Boolean(user?.admin_access?.is_superuser)
  return (
    <Page>
      <PageHeader
        title={m.admin_nav_my_account()}
        description={user?.email}
        badge={<Badge tone={superuser ? 'brand' : 'neutral'}>{adminTierLabel(user?.admin_access)}</Badge>}
      />
      <AdminAccountSettings />
    </Page>
  )
}
