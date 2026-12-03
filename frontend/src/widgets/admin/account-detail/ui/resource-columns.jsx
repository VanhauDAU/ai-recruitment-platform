import { formatDateTime } from '@/shared/lib/date-time'
import { Badge } from '@/shared/ui/core'

const updatedAt = { key: 'updated_at', title: 'Cập nhật', render: (row) => formatDateTime(row.updated_at) }
const policyHold = {
  key: 'policy_hold',
  title: 'Policy hold',
  render: (row) => (row.policy_hold ? <Badge tone="warning">{row.policy_hold_label}</Badge> : <Badge>Không giữ</Badge>),
}

// Backend chưa nhận `ordering` cho các danh sách này nên cột không sắp xếp (không sort riêng trang hiện tại).
export const RESOURCE_TABLES = {
  cvs: {
    columns: [
      { key: 'title', title: 'Tiêu đề', card: 'title' },
      { key: 'source_label', title: 'Nguồn' },
      { key: 'template_name', title: 'Template', render: (row) => row.template_name || 'Không áp dụng' },
      { key: 'processing_status_label', title: 'Xử lý' },
      { key: 'lifecycle_status_label', title: 'Phát hành' },
      { key: 'visibility_label', title: 'Hiển thị' },
      { key: 'is_default', title: 'Mặc định', render: (row) => (row.is_default ? 'Có' : 'Không') },
      updatedAt,
    ],
  },
  applications: {
    columns: [
      { key: 'job_title', title: 'Tin tuyển dụng', card: 'title' },
      { key: 'company_name', title: 'Công ty' },
      { key: 'submitted_cv_title', title: 'CV đã nộp' },
      { key: 'status_label', title: 'Trạng thái' },
      { key: 'source_label', title: 'Nguồn' },
      { key: 'applied_at', title: 'Ngày ứng tuyển', render: (row) => formatDateTime(row.applied_at) },
    ],
  },
  consents: {
    rowKey: 'consent_type',
    columns: [
      { key: 'consent_type_label', title: 'Mục đích', card: 'title' },
      { key: 'decision_label', title: 'Quyết định' },
      { key: 'policy_version', title: 'Phiên bản chính sách' },
      { key: 'decided_at', title: 'Quyết định lúc', render: (row) => formatDateTime(row.decided_at) },
    ],
  },
  jobs: {
    columns: [
      { key: 'title', title: 'Tiêu đề', card: 'title' },
      { key: 'campaign_name', title: 'Chiến dịch', render: (row) => row.campaign_name || 'Không thuộc chiến dịch' },
      { key: 'status_label', title: 'Trạng thái' },
      policyHold,
      { key: 'application_count', title: 'Hồ sơ nhận được', align: 'right' },
      { key: 'deadline', title: 'Hạn nộp' },
      updatedAt,
    ],
  },
  campaigns: {
    columns: [
      { key: 'name', title: 'Tên chiến dịch', card: 'title' },
      { key: 'status_label', title: 'Trạng thái' },
      policyHold,
      { key: 'job_count', title: 'Tin tuyển dụng', align: 'right' },
      { key: 'application_count', title: 'Hồ sơ nhận được', align: 'right' },
      updatedAt,
    ],
  },
}
