import { m } from '@/shared/config/i18n'

export const FUNNEL_STAGES = [
  { key: 'received', label: m.employer_workspace_dash_funnel_received, tone: 'neutral' },
  { key: 'shortlisted', label: m.employer_workspace_dash_funnel_shortlisted, tone: 'warning' },
  { key: 'interviewed', label: m.employer_workspace_dash_funnel_interviewed, tone: 'info' },
  { key: 'accepted', label: m.employer_workspace_dash_funnel_accepted, tone: 'success' },
  { key: 'rejected', label: m.employer_workspace_dash_funnel_rejected, tone: 'danger' },
]
