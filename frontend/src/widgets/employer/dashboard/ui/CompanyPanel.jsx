import { MapPinIcon, UsersIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_COMPANY_SETTINGS_URL } from '@/shared/config/portals'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Tóm tắt công ty đang liên kết và mã NTD (sao chép được). */
export default function CompanyPanel({ account = {} }) {
  return (
    <Panel
      title={account.company_name || m.employer_workspace_dash_company_fallback()}
      actions={<TextLink to={EMPLOYER_COMPANY_SETTINGS_URL} className="text-[13px]">{m.employer_workspace_dash_company_profile()}</TextLink>}
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[13px] text-fg-muted">
        {account.work_location_name && (
          <li className="flex min-w-0 items-center gap-2">
            <MapPinIcon aria-hidden className="size-4 shrink-0 text-fg-faint" />
            <span className="truncate">{account.work_location_name}</span>
          </li>
        )}
        {account.company_size && (
          <li className="flex items-center gap-2">
            <UsersIcon aria-hidden className="size-4 shrink-0 text-fg-faint" />
            {m.employer_workspace_dash_company_size({ size: account.company_size })}
          </li>
        )}
        {account.public_id && (
          <li className="flex items-center gap-2">
            <CodeBadge code={account.public_id} label={m.employer_workspace_employer_code_label()} />
          </li>
        )}
      </ul>
    </Panel>
  )
}
