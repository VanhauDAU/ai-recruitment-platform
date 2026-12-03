import { m } from '@/shared/config/i18n'
import { RECRUITER_APPLICATION_STATUS_LABELS } from './application-status'

/** Cột bản in của bảng hồ sơ phía NTD: chỉ những gì bảng đã hiện (tên, tin, CV, trạng thái, ngày nộp). */
export const RECRUITER_APPLICATION_PRINT_COLUMNS = [
  {
    label: m.employer_workspace_app_candidate(),
    value: (application) => application.candidate_name || application.candidate_email || m.employer_workspace_app_candidate_fallback(),
  },
  { key: 'job_title', label: m.employer_workspace_app_job() },
  {
    label: m.employer_campaign_cv_col_submitted_cv(),
    value: (application) => application.submitted_cv_title || application.cv_title || m.employer_campaign_cv_default_title(),
  },
  {
    label: m.employer_workspace_app_status_column(),
    value: (application) => RECRUITER_APPLICATION_STATUS_LABELS[application.status] || application.status,
  },
  { key: 'applied_at', label: m.employer_workspace_app_applied_date() },
]
