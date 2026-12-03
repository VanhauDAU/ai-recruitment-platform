import { ApplicationStatusBadge } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, TextLink } from '@/shared/ui/core'

const updatedAt = { key: 'updated_at', title: 'Cập nhật', render: (row) => formatDateTime(row.updated_at) }
const policyHold = {
  key: 'policy_hold',
  title: 'Policy hold',
  render: (row) => (row.policy_hold ? <Badge tone="warning">{row.policy_hold_label}</Badge> : <Badge>Không giữ</Badge>),
}

// Ô hai dòng: giá trị chính và một dòng phụ cắt gọn (rê chuột xem đủ), để bảng không nới ngang.
const stacked = (main, sub) => (
  <div className="grid min-w-0 max-w-64 gap-0.5">
    {main}
    {sub && <span className="truncate text-xs text-fg-muted" title={sub}>{sub}</span>}
  </div>
)

// Backend chưa nhận `ordering` cho các danh sách này nên cột không sắp xếp (không sort riêng trang hiện tại).
export const RESOURCE_TABLES = {
  cvs: {
    columns: [
      {
        key: 'title',
        title: m.admin_candidate_cv_col_title(),
        card: 'title',
        render: (row) => stacked(
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate font-medium" title={row.title}>{row.title}</span>
            {row.is_default && <Badge tone="brand">{m.admin_candidate_cv_default()}</Badge>}
          </span>,
          [row.source_label, row.template_name || m.admin_candidate_cv_no_template()].filter(Boolean).join(' · '),
        ),
      },
      {
        key: 'status',
        title: m.admin_candidate_cv_col_status(),
        render: (row) => stacked(<span className="text-sm">{row.lifecycle_status_label}</span>, row.processing_status_label),
      },
      { key: 'visibility_label', title: m.admin_candidate_cv_col_visibility() },
      { key: 'updated_at', title: m.admin_candidate_cv_col_updated(), render: (row) => formatDateTime(row.updated_at) },
    ],
  },
  applications: {
    columns: [
      {
        key: 'job_title',
        title: m.admin_candidate_app_col_job(),
        card: 'title',
        render: (row) => stacked(
          <TextLink quiet className="truncate font-medium" title={row.job_title} to={adminPath(`/duyet-tin/${row.job_public_id}`)}>
            {row.job_title}
          </TextLink>,
          row.company_name,
        ),
      },
      {
        key: 'submitted_cv_title',
        title: m.admin_candidate_app_col_cv(),
        render: (row) => <span className="line-clamp-2 max-w-48 text-sm" title={row.submitted_cv_title}>{row.submitted_cv_title}</span>,
      },
      {
        key: 'status',
        title: m.admin_candidate_app_col_status(),
        render: (row) => stacked(<ApplicationStatusBadge status={row.status} label={row.status_label} />, row.source_label),
      },
      {
        key: 'applied_at',
        title: m.admin_candidate_app_col_applied(),
        render: (row) => stacked(
          <span className="text-sm tabular-nums">{formatDateTime(row.applied_at)}</span>,
          row.viewed_at ? m.admin_candidate_app_viewed({ date: formatDateTime(row.viewed_at) }) : m.admin_candidate_app_not_viewed(),
        ),
      },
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
