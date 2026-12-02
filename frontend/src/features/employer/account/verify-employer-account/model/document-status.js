import { m } from '@/shared/config/i18n'

// Trạng thái duyệt của giấy tờ NTD (giấy phép, ủy quyền, định danh, văn bản DLCN).
// `setLabel`: nhãn tóm tắt cả bộ hồ sơ khi một tệp trong bộ chưa đạt.
export const DOCUMENT_STATUS = {
  pending: { tone: 'info', label: () => m.employer_account_docs_status_pending() },
  changes_requested: {
    tone: 'warning',
    label: () => m.employer_account_docs_status_changes_requested(),
    setLabel: () => m.employer_account_docs_set_changes_requested(),
  },
  approved: { tone: 'success', label: () => m.employer_account_docs_status_approved() },
  rejected: {
    tone: 'danger',
    label: () => m.employer_account_docs_status_rejected(),
    setLabel: () => m.employer_account_docs_set_rejected(),
  },
}

export const needsCorrection = (status) => status === 'rejected' || status === 'changes_requested'
