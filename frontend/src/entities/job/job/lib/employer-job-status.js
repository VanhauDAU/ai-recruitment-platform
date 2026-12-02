import { m } from '@/shared/config/i18n'

// Khóa là `effective_state` của backend: điều ứng viên đang thấy.
const STATUS_META = {
  active: { label: m.employer_job_status_active, tone: 'success' },
  hidden: { label: m.employer_job_status_hidden, tone: 'danger' },
  draft: { label: m.employer_job_status_draft, tone: 'neutral' },
  expired: { label: m.employer_job_status_expired, tone: 'warning' },
  closed: { label: m.employer_job_status_closed, tone: 'neutral' },
}

/** `{ label, tone }` trạng thái hiển thị của một tin phía NTD. */
export function employerJobStatus(job) {
  const meta = STATUS_META[job?.effective_state]
  return meta
    ? { label: meta.label(), tone: meta.tone }
    : { label: job?.status || m.employer_job_status_unknown(), tone: 'neutral' }
}

/** Bị quản trị viên hoặc tài khoản giữ lại: kiểu ẩn duy nhất khóa cả việc sửa. */
export function isJobHeld(job) {
  return Boolean(job?.visibility_hold)
}

/** Giữ vì lý do sửa được: chủ tin sửa rồi gửi lại. */
export function isJobEditableUnderHold(job) {
  return Boolean(job?.visibility_hold?.editable)
}

/** Tiêu đề hiển thị; bản nháp chưa đặt tên có nhãn riêng. */
export function jobDisplayTitle(job) {
  if (job?.title) return job.title
  return job?.status === 'draft' ? m.employer_job_list_untitled_draft() : m.employer_job_list_untitled_job()
}
