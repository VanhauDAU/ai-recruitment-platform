import { GlobeIcon } from 'lucide-react'
import { domainClaimStatusPresentation, formatDomainClaimDate } from '@/entities/account/employer-profile'
import { verificationStatusMeta } from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { Badge } from '@/shared/ui/core'
import { METHOD_LABELS } from '../model/domain-review-options'
import ClaimActions from './ClaimActions'

const CAPTION = 'text-xs text-fg-muted'

/** Cột Excel của hàng chờ tên miền: chữ thuần, cùng nhãn với bảng. */
export const DOMAIN_CLAIM_EXPORT_COLUMNS = [
  { key: 'domain', label: m.admin_company_domain_csv_domain() },
  { key: 'company_name', label: m.admin_company_domain_csv_company() },
  { key: 'company_tax_code', label: m.admin_company_domain_csv_tax_code() },
  { label: m.admin_company_domain_csv_requester(), value: (claim) => claim.requested_by_email || claim.requested_by?.email },
  { key: 'requested_by_email_verified', label: m.admin_company_domain_csv_email_verified() },
  { label: m.admin_company_domain_csv_method(), value: (claim) => METHOD_LABELS[claim.method] || claim.method },
  { key: 'manual_review_requested_at', label: m.admin_company_domain_csv_requested_at() },
  { label: m.admin_company_domain_csv_status(), value: (claim) => domainClaimStatusPresentation(claim).label },
  { key: 'review_reason', label: m.admin_company_domain_csv_reason() },
]

/** Cột hàng chờ tên miền. Backend xếp cố định (yêu cầu thủ công mới nhất trước) nên không có cột sắp xếp. */
export function domainClaimColumns({ onReview, onOpenDetail }) {
  return [
    {
      key: 'domain',
      title: 'Tên miền',
      card: 'title',
      minWidth: 180,
      render: (claim) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-medium">
            <GlobeIcon aria-hidden className="size-4 shrink-0 text-brand-strong" />
            <span className="break-all">{claim.domain}</span>
          </div>
          <div className={CAPTION}>{claim.company_name || 'Công ty chưa có tên'}</div>
          {claim.company_tax_code && <div className={CAPTION} translate="no">{`MST ${claim.company_tax_code}`}</div>}
        </div>
      ),
    },
    {
      key: 'requester',
      title: 'Người yêu cầu',
      render: (claim) => (
        <div className="min-w-0 max-w-[15rem]">
          <div className="truncate text-sm" title={claim.requested_by_email || claim.requested_by?.email}>{claim.requested_by_email || claim.requested_by?.email || '—'}</div>
          <div className={CAPTION}>{`Email đã xác thực: ${claim.requested_by_email_verified ? 'Có' : 'Chưa'}`}</div>
          {claim.requester_profile?.legal_status && (
            <div className={CAPTION}>{`Hồ sơ pháp lý: ${verificationStatusMeta(claim.requester_profile.legal_status).label}`}</div>
          )}
        </div>
      ),
    },
    {
      key: 'method',
      title: 'Phương thức',
      render: (claim) => (
        <div>
          <div className="text-sm">{METHOD_LABELS[claim.method] || claim.method}</div>
          {claim.manual_review_requested_at && <div className={CAPTION}>{formatDomainClaimDate(claim.manual_review_requested_at)}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      render: (claim) => {
        const status = domainClaimStatusPresentation(claim)
        return (
          <div className="grid min-w-0 justify-items-start gap-1">
            <Badge tone={status.tone}>{status.label}</Badge>
            {claim.review_reason && <div className="max-w-48 truncate text-xs text-fg-muted" title={claim.review_reason}>{claim.review_reason}</div>}
          </div>
        )
      },
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (claim) => <ClaimActions claim={claim} onReview={onReview} onOpenDetail={onOpenDetail} />,
    },
  ]
}
