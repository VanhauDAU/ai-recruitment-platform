import { CheckOutlined, CloseOutlined, EyeOutlined } from '@ant-design/icons'
import { Tooltip } from 'antd'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { computeSlaState, formatDurationCompact, isExportActive } from '../model/data-request-filters'

const STATUS_TONES = {
  pending: 'amber',
  completed: 'emerald',
  rejected: 'red',
  cancelled: 'slate',
}

function Stat({ label, children }) {
  return (
    <div className="wt-cell">
      <span className="wt-label">{label}</span>
      {children}
    </div>
  )
}

function slaSummaryNode(row, sla) {
  if (row.status === 'pending') {
    if (sla.state === 'overdue') {
      return (
        <span className="ws-pill ws-tone-red">
          {m.admin_privacy_sla_overdue_by({ time: formatDurationCompact(-sla.remainingHours) })}
        </span>
      )
    }
    if (sla.state === 'due_soon') {
      return (
        <span className="ws-pill ws-tone-amber">
          {m.admin_privacy_sla_remaining({ time: formatDurationCompact(sla.remainingHours) })}
        </span>
      )
    }
    return (
      <span className="ws-caption ws-muted">
        {m.admin_privacy_sla_remaining({ time: formatDurationCompact(sla.remainingHours) })}
      </span>
    )
  }
  if ((row.status === 'completed' || row.status === 'rejected') && row.handled_at) {
    return (
      <span className={`ws-caption ${sla.state === 'met' ? 'text-emerald-700' : 'text-amber-700'}`}>
        {sla.state === 'met'
          ? m.admin_privacy_sla_met({ time: formatDurationCompact(sla.durationHours) })
          : m.admin_privacy_sla_missed({ time: formatDurationCompact(sla.durationHours) })}
      </span>
    )
  }
  return null
}

/** Một dòng yêu cầu dữ liệu cá nhân trên bảng quản trị responsive. */
export default function DataRequestRow({ row, busy = false, onOpenDetail, onDecide }) {
  const sla = computeSlaState(row)
  const exportReady = isExportActive(row)
  const isEmployer = row.account.role === 'employer'
  const subjectTitle = row.account.is_deleted
    ? m.admin_privacy_anonymous_name()
    : (row.account.full_name || row.account.email)

  return (
    <article data-testid={`admin-privacy-row-${row.public_id}`} className="wt-row">
      <div className="wt-cell wt-cell--main">
        <button
          type="button"
          className="wt-title drq-subject-btn"
          onClick={() => onOpenDetail(row)}
        >
          {subjectTitle}
        </button>
        <div className="wt-meta">
          <span className="break-all text-slate-600">{row.account.email}</span>
        </div>
        <div className="wt-meta">
          <CodeBadge code={row.public_id} size="sm" />
          <CodeBadge code={row.account.public_id} size="sm" />
          <span className={`ws-pill ws-tone-${isEmployer ? 'sky' : 'cyan'}`}>
            {isEmployer ? m.admin_privacy_role_employer() : m.admin_privacy_role_candidate()}
          </span>
          {row.account.is_deleted && (
            <span className="ws-pill ws-tone-slate">{m.admin_privacy_deleted()}</span>
          )}
        </div>
      </div>

      <Stat label={m.admin_privacy_col_kind_note()}>
        <span className={`ws-pill ws-tone-${row.kind === 'erasure' ? 'red' : 'sky'}`}>
          {row.kind_label}
        </span>
        <span className={row.note ? 'drq-note-preview' : 'ws-caption ws-muted'} title={row.note || undefined}>
          {row.note || m.admin_privacy_no_note()}
        </span>
      </Stat>

      <Stat label={m.admin_privacy_col_sla()}>
        <span className="ws-strong ws-strong--sm tabular-nums">{formatDateTime(row.created_at)}</span>
        {slaSummaryNode(row, sla)}
      </Stat>

      <Stat label={m.admin_privacy_col_status()}>
        <span className={`ws-pill ws-pill--status ws-tone-${STATUS_TONES[row.status] || 'slate'}`}>
          {row.status_label}
        </span>
        {exportReady && (
          <span className="ws-caption text-emerald-700">
            {m.admin_privacy_export_until({ time: formatDateTime(row.export_available_until) })}
          </span>
        )}
        {!exportReady && row.kind === 'export' && row.status === 'completed' && row.export_available_until && (
          <span className="ws-caption ws-muted">{m.admin_privacy_export_expired()}</span>
        )}
        {row.resolution_note && (
          <span className="drq-note-preview" title={row.resolution_note}>
            {row.resolution_note}
          </span>
        )}
      </Stat>

      <Stat label={m.admin_privacy_col_handler()}>
        {row.handled_at ? (
          <>
            <span className="ws-strong ws-strong--sm break-all">{row.handled_by_email || '—'}</span>
            <span className="ws-caption ws-muted tabular-nums">{formatDateTime(row.handled_at)}</span>
          </>
        ) : (
          <span className="ws-caption ws-muted">
            {row.status === 'cancelled'
              ? m.admin_privacy_user_cancelled_handler()
              : m.admin_privacy_unassigned()}
          </span>
        )}
      </Stat>

      <div className="wt-cell wt-cell--actions">
        <div className="wt-actions drq-actions">
          <button
            type="button"
            className="wt-btn wt-btn--primary"
            onClick={() => onOpenDetail(row)}
          >
            <EyeOutlined aria-hidden />
            <span>{m.admin_privacy_view_detail()}</span>
          </button>
          {row.status === 'pending' && (
            <>
              <Tooltip title={m.admin_privacy_complete()}>
                <button
                  type="button"
                  aria-label={m.admin_privacy_complete()}
                  className={`wt-btn drq-icon-btn ${row.kind === 'erasure' ? 'drq-btn-danger' : 'drq-btn-approve'}`}
                  disabled={busy}
                  onClick={() => onDecide(row, 'complete')}
                >
                  <CheckOutlined aria-hidden />
                </button>
              </Tooltip>
              <Tooltip title={m.admin_privacy_reject()}>
                <button
                  type="button"
                  aria-label={m.admin_privacy_reject()}
                  className="wt-btn drq-icon-btn"
                  disabled={busy}
                  onClick={() => onDecide(row, 'reject')}
                >
                  <CloseOutlined aria-hidden />
                </button>
              </Tooltip>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
