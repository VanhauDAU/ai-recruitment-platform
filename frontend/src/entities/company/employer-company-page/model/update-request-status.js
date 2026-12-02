import { m } from '@/shared/config/i18n'

/** Trạng thái yêu cầu cập nhật công ty → tone + nhãn; dùng chung cho cài đặt công ty và trình dựng trang. */
export const COMPANY_UPDATE_REQUEST_STATUS = {
  pending: { tone: 'progress', label: m.employer_company_update_status_pending() },
  submitted: { tone: 'info', label: m.employer_company_request_submitted() },
  in_review: { tone: 'progress', label: m.employer_company_request_in_review() },
  changes_requested: { tone: 'warning', label: m.employer_company_update_status_changes_requested() },
  approved: { tone: 'success', label: m.employer_company_update_status_approved() },
  rejected: { tone: 'danger', label: m.employer_company_update_status_rejected() },
  withdrawn: { tone: 'neutral', label: m.employer_company_update_status_withdrawn() },
  cancelled: { tone: 'neutral', label: m.employer_company_update_status_cancelled() },
}

/** Yêu cầu còn mở (chưa duyệt/từ chối/rút): chỉ một yêu cầu như vậy mỗi người. */
export const OPEN_UPDATE_REQUEST_STATUSES = new Set(['pending', 'submitted', 'in_review', 'changes_requested'])
