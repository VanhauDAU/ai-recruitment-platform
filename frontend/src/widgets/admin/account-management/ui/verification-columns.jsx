import { EyeIcon } from 'lucide-react'
import { verificationStatusMeta } from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, LinkButton, TextLink } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { canReviewVerification, VERIFICATION_STATUS_TONES } from '../model/verification-query'
import { Caption, Readiness, Stack, WaitingTime } from './VerificationCells'

const detailPath = (row) => `${adminPath(`/nha-tuyen-dung/${row.user_public_id}`)}?tab=verification`

/** Cột hàng chờ xác thực NTD; mọi cột dữ liệu sắp xếp phía server. */
export function verificationColumns(originState) {
  return [
    {
      key: 'recruiter',
      title: m.admin_verify_queue_col_recruiter(),
      sortField: 'recruiter__user__full_name',
      card: 'title',
      render: (row) => (
        <Stack>
          <TextLink quiet className="font-medium" state={originState} to={detailPath(row)}>{row.full_name || row.email}</TextLink>
          <Caption className="break-all text-fg-muted">{row.email}</Caption>
          <div className="flex flex-wrap items-center gap-1">
            <CodeBadge code={row.public_id} size="sm" />
            {row.revision > 1 && <Badge>{m.admin_verify_queue_cycle({ revision: row.revision })}</Badge>}
            {row.resubmission_locked && <Badge tone="danger">{m.admin_verify_queue_resubmission_locked()}</Badge>}
          </div>
        </Stack>
      ),
    },
    {
      key: 'company',
      title: m.admin_verify_queue_col_company(),
      sortField: 'company__company_name',
      render: (row) => {
        const duplicates = row.company?.duplicate_tax_code_company_count || 0
        return (
          <Stack>
            <span className="max-w-56 truncate text-sm font-medium" title={row.company?.name}>
              {row.company?.name || m.admin_verify_queue_no_company()}
            </span>
            <Caption>
              <span translate="no">
                {row.company?.tax_code ? m.admin_verify_queue_tax({ code: row.company.tax_code }) : m.admin_verify_queue_no_tax()}
              </span>
            </Caption>
            {duplicates > 0 && <Badge tone="warning">{m.admin_verify_queue_duplicate_tax({ count: duplicates })}</Badge>}
          </Stack>
        )
      },
    },
    {
      key: 'status',
      title: m.admin_verify_queue_col_status(),
      sortField: 'status',
      render: (row) => (
        <Stack>
          <Badge tone={VERIFICATION_STATUS_TONES[row.status]}>{verificationStatusMeta(row.status).label}</Badge>
          {row.pending_document_count > 0
            ? <Badge tone="warning">{m.admin_verify_queue_pending_docs({ count: row.pending_document_count })}</Badge>
            : row.current_document_count > 0 && <Caption>{m.admin_verify_queue_current_docs({ count: row.current_document_count })}</Caption>}
        </Stack>
      ),
    },
    {
      key: 'readiness',
      title: m.admin_verify_queue_col_readiness(),
      sortField: 'current_document_count',
      // Vùng bảng 640–960px ẩn cột này (vẫn xem trong hồ sơ xác thực); dưới 640px là thẻ, hiện đủ.
      className: '@min-[40rem]:@max-[60rem]:hidden',
      render: (row) => <Readiness row={row} />,
    },
    {
      key: 'submitted',
      title: m.admin_verify_queue_col_submitted(),
      sortField: 'submitted_at',
      render: (row) => (
        <Stack>
          <span className="text-sm tabular-nums">{formatDateTime(row.submitted_at, { fallback: m.admin_verify_queue_not_submitted() })}</span>
          <WaitingTime row={row} />
        </Stack>
      ),
    },
    {
      key: 'actions',
      title: m.admin_verify_queue_col_actions(),
      align: 'right',
      card: 'plain',
      render: (row) => (
        <LinkButton size="sm" variant={canReviewVerification(row) ? 'primary' : 'secondary'} icon={<EyeIcon aria-hidden />} state={originState} to={detailPath(row)}>
          {canReviewVerification(row) ? m.admin_verify_queue_action_review() : m.admin_verify_queue_action_view()}
        </LinkButton>
      ),
    },
  ]
}
