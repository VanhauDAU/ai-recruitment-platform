import { EyeOutlined } from '@ant-design/icons'
import { Tooltip } from 'antd'
import { Link } from 'react-router'
import {
  VERIFICATION_CHECK_LABELS,
  verificationStatusMeta,
} from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime, formatElapsed } from '@/shared/lib/date-time'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Stat } from './AccountRowParts'
import { VERIFICATION_STATUS_TONES, verificationWaitTone } from '../model/verification-query'

const ACTIONABLE_STATUSES = new Set(['pending', 'in_review'])

/** Một dòng hồ sơ xác thực nhà tuyển dụng trong hàng chờ responsive. */
export default function VerificationQueueRow({ row, originState }) {
  const statusMeta = verificationStatusMeta(row.status)
  const detailPath = `${adminPath(`/nha-tuyen-dung/${row.user_public_id}`)}?tab=verification`
  const missingCount = row.missing_steps?.length || 0
  const missingHint = missingCount > 0
    ? row.missing_steps.map((key) => VERIFICATION_CHECK_LABELS[key] || key).join(', ')
    : undefined
  const isWaiting = (ACTIONABLE_STATUSES.has(row.status) || row.pending_document_count > 0)
    && Boolean(row.submitted_at)
  const waitTone = isWaiting ? verificationWaitTone(row.submitted_at) : 'muted'
  const duplicateTaxCount = row.company?.duplicate_tax_code_company_count || 0
  const canReview = ACTIONABLE_STATUSES.has(row.status) || row.pending_document_count > 0

  return (
    <article data-testid={`admin-verification-row-${row.public_id}`} className="wt-row">
      <div className="wt-cell wt-cell--main">
        <Link className="wt-title" state={originState} to={detailPath}>
          {row.full_name || row.email}
        </Link>
        <div className="wt-meta">
          <span className="break-all text-slate-600">{row.email}</span>
        </div>
        <div className="wt-meta">
          <CodeBadge code={row.public_id} size="sm" />
          {row.revision > 1 && (
            <span className="ws-pill ws-tone-slate">
              {m.admin_verify_queue_cycle({ revision: row.revision })}
            </span>
          )}
          {row.resubmission_locked && (
            <span className="ws-pill ws-tone-red">
              {m.admin_verify_queue_resubmission_locked()}
            </span>
          )}
        </div>
      </div>

      <Stat label={m.admin_verify_queue_col_company()}>
        <strong className="ws-strong ws-strong--sm aml-truncate" title={row.company?.name}>
          {row.company?.name || m.admin_verify_queue_no_company()}
        </strong>
        <span className="ws-caption ws-muted" translate="no">
          {row.company?.tax_code
            ? m.admin_verify_queue_tax({ code: row.company.tax_code })
            : m.admin_verify_queue_no_tax()}
        </span>
        {duplicateTaxCount > 0 && (
          <span className="ws-pill ws-tone-orange">
            {m.admin_verify_queue_duplicate_tax({ count: duplicateTaxCount })}
          </span>
        )}
      </Stat>

      <Stat label={m.admin_verify_queue_col_status()}>
        <span className={`ws-pill ws-pill--status ws-tone-${VERIFICATION_STATUS_TONES[row.status] || 'slate'}`}>
          {statusMeta.label}
        </span>
        {row.pending_document_count > 0 ? (
          <span className="ws-pill ws-tone-amber">
            {m.admin_verify_queue_pending_docs({ count: row.pending_document_count })}
          </span>
        ) : (
          row.current_document_count > 0 && (
            <span className="ws-caption ws-muted">
              {m.admin_verify_queue_current_docs({ count: row.current_document_count })}
            </span>
          )
        )}
      </Stat>

      <Stat label={m.admin_verify_queue_col_readiness()}>
        {missingCount === 0 ? (
          <span className="ws-pill ws-tone-emerald">{m.admin_verify_queue_ready_steps()}</span>
        ) : (
          <Tooltip title={missingHint}>
            <span className="ws-pill ws-tone-slate">
              {m.admin_verify_queue_missing_steps({ count: missingCount })}
            </span>
          </Tooltip>
        )}
        <span className={`ws-caption ${row.phone_verified ? 'text-emerald-700' : 'text-amber-700'}`}>
          {row.phone_verified
            ? m.admin_verify_queue_phone_ok()
            : m.admin_verify_queue_phone_missing()}
        </span>
      </Stat>

      <Stat label={m.admin_verify_queue_col_submitted()}>
        <span className="ws-strong ws-strong--sm tabular-nums">
          {formatDateTime(row.submitted_at, { fallback: m.admin_verify_queue_not_submitted() })}
        </span>
        {isWaiting && (
          waitTone === 'muted' ? (
            <span className="ws-caption ws-muted">
              {m.admin_verify_queue_waiting({ elapsed: formatElapsed(row.submitted_at) })}
            </span>
          ) : (
            <span className={`ws-pill ws-tone-${waitTone}`}>
              {m.admin_verify_queue_waiting({ elapsed: formatElapsed(row.submitted_at) })}
            </span>
          )
        )}
      </Stat>

      <div className="wt-cell wt-cell--actions">
        <div className="wt-actions">
          <Link className="wt-btn wt-btn--primary" state={originState} to={detailPath}>
            <EyeOutlined aria-hidden />
            <span>
              {canReview
                ? m.admin_verify_queue_action_review()
                : m.admin_verify_queue_action_view()}
            </span>
          </Link>
        </div>
      </div>
    </article>
  )
}
