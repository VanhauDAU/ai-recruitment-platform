import { ArrowRightIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, IconButton } from '@/shared/ui/core'

const CHANGE_FIELD_LABELS = {
  address: 'Địa chỉ',
  business_type: 'Loại hình',
  company_name: 'Tên pháp lý',
  company_size: 'Quy mô',
  cover_image_url: 'Ảnh bìa',
  description: 'Giới thiệu',
  email: 'Email công ty',
  employee_benefits: 'Phúc lợi',
  founded_year: 'Năm thành lập',
  gallery_additions: 'Thư viện ảnh',
  has_no_logo: 'Trạng thái logo',
  has_no_website: 'Trạng thái website',
  industries: 'Lĩnh vực',
  logo_url: 'Logo',
  markets: 'Thị trường',
  phone: 'Số điện thoại',
  primary_industry: 'Lĩnh vực chính',
  target_customers: 'Khách hàng mục tiêu',
  tax_code: 'Mã số thuế',
  trade_name: 'Tên giao dịch',
  website_url: 'Website',
  headline: 'Khẩu hiệu',
  culture: 'Văn hoá công ty',
  video_url: 'Video giới thiệu',
  social_links: 'Mạng xã hội',
  benefits: 'Phúc lợi dạng thẻ',
  offices: 'Văn phòng',
}

export const UPDATE_STATUS_OPTIONS = [
  { value: 'submitted', label: 'Chờ tiếp nhận', tone: 'info' },
  { value: 'in_review', label: 'Đang thẩm định', tone: 'warning' },
  { value: 'changes_requested', label: 'Chờ nhà tuyển dụng sửa', tone: 'warning' },
]

const formatDate = (value) => formatDateTime(value, { fallback: 'Chưa gửi' })
const sensitivityLabel = (row) => (row.is_sensitive ? m.admin_company_update_legal() : m.admin_company_update_operational())
const statusLabel = (row) => UPDATE_STATUS_OPTIONS.find((option) => option.value === row.status)?.label || row.status_label || row.status

/** Cột Excel của hàng chờ: chữ thuần, cùng nhãn với bảng. */
export const COMPANY_UPDATE_EXPORT_COLUMNS = [
  { label: m.admin_company_update_csv_company(), value: (row) => row.company?.name },
  { label: m.admin_company_update_csv_tax_code(), value: (row) => row.company?.tax_code },
  { label: m.admin_company_update_csv_status(), value: statusLabel },
  { key: 'requested_by_email', label: m.admin_company_update_csv_requester() },
  { label: m.admin_company_update_csv_changes(), value: (row) => Object.keys(row.changes || {}).map((field) => CHANGE_FIELD_LABELS[field] || field) },
  { label: m.admin_company_update_csv_level(), value: sensitivityLabel },
  { label: m.admin_company_update_csv_documents(), value: (row) => row.documents?.length || 0 },
  { key: 'created_at', label: m.admin_company_update_csv_created() },
]

function changeSummary(changes) {
  const fields = Object.keys(changes || {})
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap gap-1">
        {fields.slice(0, 3).map((field) => <Badge key={field}>{CHANGE_FIELD_LABELS[field] || field}</Badge>)}
        {fields.length > 3 && <Badge>+{fields.length - 3}</Badge>}
      </div>
      <span className="text-xs text-fg-muted">{fields.length} trường thông tin được đề nghị thay đổi</span>
    </div>
  )
}

/** Cột hàng chờ yêu cầu cập nhật công ty; `sortField` khớp danh sách ordering của máy chủ. */
export function companyUpdateColumns({ onOpen }) {
  return [
    {
      key: 'company',
      title: 'Công ty',
      sortField: 'company__company_name',
      card: 'title',
      minWidth: 220,
      render: (row) => {
        const status = UPDATE_STATUS_OPTIONS.find((option) => option.value === row.status)
        return (
          <div className="grid justify-items-start gap-1">
            <span className="font-semibold">{row.company?.name}</span>
            <span className="text-xs text-fg-muted">{row.company?.tax_code ? `MST ${row.company.tax_code}` : row.company?.public_id}</span>
            <Badge tone={status?.tone}>{status?.label || row.status_label || row.status}</Badge>
          </div>
        )
      },
    },
    {
      key: 'requester', hideBelow: 'md',
      title: 'Người đề nghị',
      sortField: 'requested_by__email',
      minWidth: 170,
      render: (row) => (
        <div className="grid min-w-0 max-w-[14rem]">
          <span className="truncate font-medium" title={row.requested_by_email}>{row.requested_by_email}</span>
          <span className="truncate text-xs text-fg-muted">{row.requested_by_public_id}</span>
        </div>
      ),
    },
    { key: 'changes', title: 'Nội dung thay đổi', sortField: 'change_count', minWidth: 240, render: (row) => changeSummary(row.changes) },
    {
      key: 'sensitivity', hideBelow: 'md',
      title: 'Mức độ & hồ sơ',
      sortField: 'is_sensitive',
      render: (row) => (
        <div className="grid justify-items-start gap-1">
          <Badge tone={row.is_sensitive ? 'danger' : 'info'}>{sensitivityLabel(row)}</Badge>
          <span className="text-xs text-fg-muted">
            {row.documents?.length || 0} tài liệu{row.proof_type_label ? ` · ${row.proof_type_label}` : ''}
          </span>
        </div>
      ),
    },
    {
      key: 'updated_at',
      title: 'Tiếp nhận',
      sortField: 'updated_at',
      render: (row) => (
        <div className="grid text-sm">
          <span>{formatDate(row.updated_at)}</span>
          <span className="text-xs text-fg-muted">Gửi {formatDate(row.created_at)}</span>
        </div>
      ),
    },
    {
      key: 'action',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <IconButton size="sm" variant="secondary" label="Mở yêu cầu" onClick={() => onOpen(row)}>
          <ArrowRightIcon aria-hidden />
        </IconButton>
      ),
    },
  ]
}
