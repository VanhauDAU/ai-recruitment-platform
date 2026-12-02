import { m } from '@/shared/config/i18n'
import { LinkButton, ResultState } from '@/shared/ui/core'

export default function NotFound() {
  return (
    <ResultState
      status="404"
      title="404"
      description={m.common_not_found_description()}
      action={<LinkButton to="/" variant="primary">{m.common_not_found_home()}</LinkButton>}
    />
  )
}
