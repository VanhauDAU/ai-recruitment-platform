import { CircleCheckIcon, CircleIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { Alert, Badge, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

// Huy hiệu Sấm Chớp (ADR-0027): hệ thống tự cấp khi NTD trả lời hồ sơ đúng hạn, đều đặn.
function criterionText(item, badge) {
  switch (item.code) {
    case 'enough_applications':
      return m.employer_workspace_dash_flash_enough({ value: item.value, target: item.target, days: badge.window_days })
    case 'response_rate':
      return m.employer_workspace_dash_flash_rate({ value: item.value ?? 0, target: item.target, hours: badge.response_hours })
    case 'recent_activity':
      return m.employer_workspace_dash_flash_recent({ days: item.target })
    default:
      return item.met
        ? m.employer_workspace_dash_flash_no_overdue()
        : m.employer_workspace_dash_flash_overdue({ count: item.value })
  }
}

export default function FlashBadgePanel({ badge }) {
  if (!badge?.enabled) return null
  const needsReply = badge.overdue_count > 0 || badge.at_risk_count > 0

  return (
    <Panel
      title={m.employer_workspace_dash_flash_title()}
      description={m.employer_workspace_dash_flash_description()}
      actions={(
        <Badge tone={badge.qualified ? 'success' : 'neutral'}>
          {badge.qualified ? m.employer_workspace_dash_flash_earned() : m.employer_workspace_dash_flash_not_earned()}
        </Badge>
      )}
      footer={<p className="m-0 text-xs text-fg-subtle">{m.employer_workspace_dash_flash_hourly()}</p>}
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {badge.criteria.map((item) => (
          <li key={item.code} data-criterion={item.code} className="flex items-start gap-2 text-sm text-fg">
            {item.met
              ? <CircleCheckIcon role="img" aria-label={m.employer_workspace_dash_flash_met()} className="mt-0.5 size-4 shrink-0 text-success" />
              : <CircleIcon role="img" aria-label={m.employer_workspace_dash_flash_unmet()} className="mt-0.5 size-4 shrink-0 text-fg-faint" />}
            <span>{criterionText(item, badge)}</span>
          </li>
        ))}
      </ul>
      {badge.at_risk_count > 0 && (
        <Alert tone="warning" title={m.employer_workspace_dash_flash_at_risk({ count: badge.at_risk_count })} className="mt-3" />
      )}
      {needsReply && (
        <TextLink to={employerAppPath('/ho-so-ung-tuyen')} className="mt-3 inline-block text-sm font-semibold">
          {m.employer_workspace_dash_flash_reply()}
        </TextLink>
      )}
    </Panel>
  )
}
