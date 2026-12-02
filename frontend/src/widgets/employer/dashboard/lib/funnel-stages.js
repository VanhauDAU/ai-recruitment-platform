import { m } from '@/shared/config/i18n'

// Các bước tuyển dụng của phễu và của từng tin, theo thứ tự trả về từ `/employer/dashboard/`.
export const FUNNEL_STAGES = [
  { key: 'received', label: m.employer_workspace_dash_funnel_received },
  { key: 'shortlisted', label: m.employer_workspace_dash_funnel_shortlisted },
  { key: 'interviewed', label: m.employer_workspace_dash_funnel_interviewed },
  { key: 'accepted', label: m.employer_workspace_dash_funnel_accepted },
  { key: 'rejected', label: m.employer_workspace_dash_funnel_rejected },
]
