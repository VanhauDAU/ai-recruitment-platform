import { adminPath } from '@/shared/config/portals'
import { LinkButton, ResultState } from '@/shared/ui/core'
import { Page } from '@/shared/ui/layout'

export default function AccessDenied() {
  return (
    <Page>
      <ResultState
        status="403"
        title="Không có quyền truy cập"
        description="Khu vực này chỉ dành cho superuser."
        action={<LinkButton variant="primary" to={adminPath('/tong-quan')}>Về bảng điều khiển</LinkButton>}
      />
    </Page>
  )
}
