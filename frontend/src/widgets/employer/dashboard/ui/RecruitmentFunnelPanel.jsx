import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { TextLink } from '@/shared/ui/core'
import FunnelChart from '@/shared/ui/funnel-chart/FunnelChart'
import { Panel } from '@/shared/ui/layout'
import { FUNNEL_STAGES } from '../lib/funnel-stages'

export default function RecruitmentFunnelPanel({ funnel = {} }) {
  const stages = FUNNEL_STAGES.map(({ key, label, tone }) => ({ key, tone, label: label(), value: funnel[key] }))
  return (
    <Panel
      title={m.employer_workspace_dash_funnel_title()}
      description={m.employer_workspace_dash_funnel_description()}
      actions={<TextLink to={employerAppPath('/ho-so-ung-tuyen')} className="text-[13px]">{m.employer_workspace_dash_view_all()}</TextLink>}
    >
      <FunnelChart stages={stages} label={m.employer_workspace_dash_funnel_title()} />
    </Panel>
  )
}
