import { EyeIcon } from 'lucide-react'
import { verificationStatusMeta } from '@/entities/company/admin-employer-verification'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Badge, Button } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { statusTone } from '../model/status-tone'

/** Đầu hồ sơ xác thực: công ty, người nộp, trạng thái, vài dữ kiện một dòng và nút nhận xử lý. */
export default function VerificationCaseHeader({ verificationCase, pendingDocumentCount, starting, onStart }) {
  const { status, revision, company } = verificationCase
  const duplicateCount = company?.duplicate_tax_code_company_count || 0
  const notices = [
    duplicateCount > 0 && `MST trùng với ${duplicateCount} hồ sơ công ty khác · kiểm tra NTD đã chọn đúng công ty`,
    status === 'pending' && revision > 1 && 'NTD đã thay đủ giấy tờ bị yêu cầu sửa · chọn Nhận xử lý lại để duyệt vòng mới',
  ].filter(Boolean)
  const facts = [
    ['Nộp gần nhất', formatDateTime(verificationCase.submitted_at, { fallback: 'Chưa có' })],
    ['Người xử lý', verificationCase.reviewer_email || 'Chưa phân công'],
    ['Mã số thuế', company?.tax_code || 'Chưa cập nhật'],
    ['Điện thoại', verificationCase.phone_verified ? 'Đã xác minh' : 'Chưa xác minh'],
  ]

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 text-base font-semibold text-fg">{company?.name || 'Chưa liên kết công ty'}</h2>
            <Badge tone={statusTone(status)}>{verificationStatusMeta(status).label}</Badge>
            {revision > 1 && <Badge>{`Phiên nộp lại ${revision}`}</Badge>}
            {pendingDocumentCount > 0 && <Badge tone="warning">{`${pendingDocumentCount} giấy tờ chờ duyệt`}</Badge>}
          </div>
          <p className="m-0 mt-0.5 text-[13px] break-all text-fg-muted">
            {`${verificationCase.full_name || 'Chưa cập nhật họ tên'} · ${verificationCase.email}`}
          </p>
        </div>
        {status === 'pending' && (
          <Button size="sm" variant="primary" icon={<EyeIcon aria-hidden />} loading={starting} onClick={onStart}>
            {revision > 1 ? 'Nhận xử lý lại' : 'Nhận xử lý'}
          </Button>
        )}
      </div>
      <dl className="m-0 mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
        {facts.map(([label, value]) => (
          <div key={label} className="flex min-w-0 gap-1.5">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="m-0 font-medium break-all text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      {notices.length > 0 && <Alert className="mt-3" tone={duplicateCount ? 'warning' : 'info'} title={notices.join(' · ')} />}
    </Panel>
  )
}
