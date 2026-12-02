import { APPLICATION_STATUS_TONES } from '@/entities/application/application'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatNumber } from '@/shared/lib/format'
import { TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import Meter from './Meter'

// Mỗi bước phễu mang tone của trạng thái hồ sơ tương ứng.
const STAGES = [
  { key: 'received', status: 'submitted', label: m.employer_workspace_dash_funnel_received },
  { key: 'shortlisted', status: 'shortlisted', label: m.employer_workspace_dash_funnel_shortlisted },
  { key: 'interviewed', status: 'interviewed', label: m.employer_workspace_dash_funnel_interviewed },
  { key: 'accepted', status: 'accepted', label: m.employer_workspace_dash_funnel_accepted },
  { key: 'rejected', status: 'rejected', label: m.employer_workspace_dash_funnel_rejected },
]
const percentFormatter = new Intl.NumberFormat(getIntlLocale(), { style: 'percent', maximumFractionDigits: 1 })

/** Số hồ sơ đã tới từng bước, thanh dài theo tỉ lệ so với số hồ sơ nhận được. */
export default function RecruitmentFunnelPanel({ funnel = {} }) {
  const received = Number(funnel.received || 0)
  return (
    <Panel
      title={m.employer_workspace_dash_funnel_title()}
      description={m.employer_workspace_dash_funnel_description()}
      actions={<TextLink to={employerAppPath('/ho-so-ung-tuyen')} className="text-[13px]">{m.employer_workspace_dash_view_all()}</TextLink>}
    >
      <ol aria-label={m.employer_workspace_dash_funnel_title()} className="m-0 flex list-none flex-col gap-3.5 p-0">
        {STAGES.map((stage, index) => {
          const count = Number(funnel[stage.key] || 0)
          const share = received ? count / received : 0
          const label = stage.label()
          return (
            <li key={stage.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-fg-muted">{label}</span>
                <span className="tabular-nums">
                  <strong className="font-semibold text-fg">{formatNumber(count)}</strong>
                  {index > 0 && received > 0 && <span className="ml-1.5 text-fg-subtle">{percentFormatter.format(share)}</span>}
                </span>
              </div>
              <Meter value={share * 100} tone={APPLICATION_STATUS_TONES[stage.status]} label={`${label}: ${formatNumber(count)}`} />
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
