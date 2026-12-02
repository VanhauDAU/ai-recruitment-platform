import { CirclePauseIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { EmptyState, LinkButton } from '@/shared/ui/core'

/** Admin đang tạm dừng đăng ký ở cổng này (SiteSetting *_allow_registration, ADR-0026). */
export default function RegistrationClosedNotice({ loginPath }) {
  return (
    <div role="status">
      <EmptyState
        icon={<CirclePauseIcon />}
        titleAs="h2"
        title={m.auth_registration_closed_title()}
        description={m.auth_registration_closed_text()}
        action={<LinkButton to={loginPath} variant="primary">{m.auth_registration_closed_login()}</LinkButton>}
      />
    </div>
  )
}
