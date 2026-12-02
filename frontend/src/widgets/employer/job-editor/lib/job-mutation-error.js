import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'

// Backend từ chối đăng tin kèm lý do máy đọc được: hiện nhãn của các lý do thay vì câu chung.
export function jobMutationErrorMessage(error, fallback) {
  const data = error?.response?.data
  if (data?.code === 'JOB_PUBLICATION_BLOCKED' && Array.isArray(data.blocked_reasons)) {
    const reasons = data.blocked_reasons.map((item) => item.label).filter(Boolean).join(' ')
    return reasons ? m.employer_job_edit_publish_blocked_reasons({ reasons }) : m.employer_job_edit_publish_blocked()
  }
  return getApiErrorMessage(error, fallback)
}
