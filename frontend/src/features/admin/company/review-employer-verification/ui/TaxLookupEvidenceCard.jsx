import { ChevronDownIcon, ChevronUpIcon, RefreshCwIcon } from 'lucide-react'
import { useState } from 'react'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Badge, Button } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import { getTaxReviewState } from '../model/tax-review-state'

const STATUS_META = {
  pending: { tone: 'info', label: 'Đang tra cứu' },
  found: { tone: 'success', label: 'Đã tìm thấy' },
  not_found: { tone: 'warning', label: 'Không tìm thấy' },
  unavailable: { tone: 'warning', label: 'Nguồn không khả dụng' },
  invalid_response: { tone: 'danger', label: 'Phản hồi không hợp lệ' },
}

const COMPARISON_META = {
  match: { tone: 'success', label: 'Khớp' },
  mismatch: { tone: 'danger', label: 'Khác dữ liệu' },
  unavailable: { tone: 'neutral', label: 'Chưa đối chiếu' },
}

const COLUMNS = [
  { key: 'label', title: 'Thông tin', card: 'title' },
  { key: 'submitted', title: 'NTD đã gửi' },
  { key: 'returned', title: 'Nguồn tra cứu' },
  {
    key: 'comparison',
    title: 'So khớp',
    render: (row) => {
      const meta = COMPARISON_META[row.comparison] || COMPARISON_META.unavailable
      return <Badge tone={meta.tone}>{meta.label}</Badge>
    },
  },
]

function comparisonRows(evidence) {
  const comparison = evidence.comparison || {}
  return [
    {
      key: 'tax_code',
      label: 'Mã số thuế',
      submitted: evidence.tax_code || 'Chưa có',
      returned: evidence.returned_tax_code || 'Không có dữ liệu',
      comparison: comparison.tax_code,
    },
    {
      key: 'company_name',
      label: 'Tên đăng ký',
      submitted: evidence.submitted_company_name || 'Chưa có',
      returned: evidence.registered_name || 'Không có dữ liệu',
      comparison: comparison.company_name,
    },
  ]
}

function EvidenceDetails({ evidence, recruiterCompanyRole }) {
  const status = STATUS_META[evidence.status] || { tone: 'neutral', label: evidence.status_label || evidence.status }
  const scope = recruiterCompanyRole === 'member'
    ? 'Tài khoản này là thành viên của công ty. Kết quả chỉ đối chiếu pháp nhân của công ty trong hồ sơ xác thực quyền đại diện; không có nghĩa người này đã tạo hoặc chỉnh sửa công ty.'
    : 'Kết quả chỉ đối chiếu pháp nhân của công ty trong hồ sơ xác thực quyền đại diện; không phải lịch sử tạo hoặc chỉnh sửa công ty.'
  return (
    <div className="grid gap-3 text-[13px] text-fg-muted">
      <p className="m-0">{`${scope} Yêu cầu cập nhật công ty được xử lý ở luồng riêng.`}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={status.tone}>{status.label}</Badge>
        <Badge>VietQR.io</Badge>
        <span>{`Phiên ${evidence.workflow_revision} · ${formatDateTime(evidence.completed_at || evidence.created_at, { fallback: 'Chưa hoàn tất' })}`}</span>
      </div>
      <DataTable columns={COLUMNS} rows={comparisonRows(evidence)} rowKey="key" caption="Đối chiếu thuế" />
      {(evidence.international_name || evidence.short_name) && (
        <p className="m-0">
          {evidence.international_name && `Tên quốc tế: ${evidence.international_name}. `}
          {evidence.short_name && `Tên ngắn: ${evidence.short_name}.`}
        </p>
      )}
    </div>
  )
}

/** Kết quả tra cứu mã số thuế so với thông tin NTD khai; chi tiết bảng so khớp mở khi cần. */
export default function TaxLookupEvidenceCard({ evidence, recruiterCompanyRole, canRefresh, refreshing, onRefresh }) {
  const [expanded, setExpanded] = useState(false)
  const reviewState = getTaxReviewState(evidence)
  const heading = !evidence || reviewState.requiresManualApproval
    ? 'Cần đối chiếu thủ công'
    : (STATUS_META[evidence.status]?.label || evidence.status_label || evidence.status)
  const tone = reviewState.blocksApproval ? 'info' : reviewState.requiresManualApproval ? 'warning' : 'success'
  const message = evidence
    ? reviewState.message
    : 'Chưa có kết quả tra cứu cho phiên hồ sơ này. Admin cần kiểm tra giấy tờ pháp lý trước khi duyệt.'

  return (
    <Panel
      title="Đối chiếu thuế"
      actions={canRefresh && (
        <Button size="sm" icon={<RefreshCwIcon aria-hidden />} loading={refreshing} onClick={onRefresh}>Tra cứu lại</Button>
      )}
    >
      <div className="grid gap-3">
        <Alert tone={evidence ? tone : 'info'} title={`${heading} · ${message}`} />
        {evidence && (
          <>
            <Button
              size="sm"
              variant="link"
              className="justify-self-start"
              iconRight={expanded ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />}
              aria-expanded={expanded}
              onClick={() => setExpanded((current) => !current)}
            >
              Xem dữ liệu đối chiếu
            </Button>
            {expanded && <EvidenceDetails evidence={evidence} recruiterCompanyRole={recruiterCompanyRole} />}
          </>
        )}
      </div>
    </Panel>
  )
}
