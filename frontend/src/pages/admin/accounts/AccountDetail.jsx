import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { adminAccountKeys, getAdminAccount } from '@/entities/account/admin-account'
import { EditAccountProfileButton } from '@/features/admin/account/edit-admin-account-profile'
import { m } from '@/shared/config/i18n'
import { QueryState, SkeletonBlock } from '@/shared/ui/core'
import { Page, PageHeader } from '@/shared/ui/layout'
import {
  AccountBadges,
  AccountContact,
  AdminAccountDetail,
  useAccountDetailRoute,
} from '@/widgets/admin/account-detail'

/** Chi tiết một tài khoản; `routeScope="recruiters"` khi mở từ danh sách nhà tuyển dụng. */
export default function AccountDetail({ routeScope = 'users' }) {
  const { publicId } = useParams()
  const query = useQuery({
    queryKey: adminAccountKeys.detail(publicId),
    queryFn: ({ signal }) => getAdminAccount(publicId, { signal }),
  })
  const account = query.data
  const { back, backLabel, redirecting } = useAccountDetailRoute({ account, publicId, routeScope })
  const pageTitle = routeScope === 'recruiters' ? m.admin_recruiter_detail_title() : m.admin_account_detail_title()

  return (
    <Page width="wide">
      <PageHeader
        back={back}
        backLabel={backLabel}
        title={account ? account.full_name || m.admin_recruiter_no_name() : pageTitle}
        badge={account && <AccountBadges account={account} />}
        meta={account && <AccountContact account={account} />}
        actions={account && <EditAccountProfileButton account={account} />}
      />
      <QueryState query={query} skeleton={<SkeletonBlock rows={8} />}>
        {(data) => !redirecting && <AdminAccountDetail key={data.public_id} account={data} />}
      </QueryState>
    </Page>
  )
}
