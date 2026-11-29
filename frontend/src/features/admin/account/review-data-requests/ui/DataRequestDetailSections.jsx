import {
  ArrowRightOutlined,
  DeleteOutlined,
  ExportOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons'
import { Tag } from 'antd'
import { Link } from 'react-router'
import { ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { DATA_REQUEST_STATUS_COLORS } from '@/entities/account/data-request'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { computeSlaState, formatDurationCompact, isExportActive } from '../model/data-request-filters'

const formatNumber = (value) => Number(value ?? 0).toLocaleString(getIntlLocale())

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-slate-800">{children || '—'}</dd>
    </div>
  )
}

function FootprintItem({ label, value }) {
  return (
    <div className="drq-footprint-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function slaHeroText(detail, sla) {
  if (detail.status === 'pending') {
    return sla.state === 'overdue'
      ? m.admin_privacy_sla_overdue_by({ time: formatDurationCompact(-sla.remainingHours) })
      : m.admin_privacy_sla_remaining({ time: formatDurationCompact(sla.remainingHours) })
  }
  if ((detail.status === 'completed' || detail.status === 'rejected') && detail.handled_at) {
    return sla.state === 'met'
      ? m.admin_privacy_sla_met({ time: formatDurationCompact(sla.durationHours) })
      : m.admin_privacy_sla_missed({ time: formatDurationCompact(sla.durationHours) })
  }
  return detail.status_label
}

export function DetailHero({ detail, account }) {
  const isErasure = detail.kind === 'erasure'
  const sla = computeSlaState(detail)
  const exportReady = isExportActive(detail)

  return (
    <section className="drq-detail-hero">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-base text-emerald-400" aria-hidden>
              {isErasure ? <DeleteOutlined /> : <ExportOutlined />}
            </span>
            <h3 className="m-0 text-base font-bold text-white">{detail.kind_label}</h3>
            <Tag color={DATA_REQUEST_STATUS_COLORS[detail.status]} className="!m-0">
              {detail.status_label}
            </Tag>
          </div>
          <p className="mt-2 break-all text-sm font-medium text-slate-200">
            {account.is_deleted
              ? m.admin_privacy_anonymous_name()
              : (account.full_name || m.admin_privacy_unnamed())}
            {' · '}
            {account.email}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <CodeBadge code={account.public_id} size="sm" />
            <span>
              {account.role === 'employer'
                ? m.admin_privacy_role_employer()
                : m.admin_privacy_role_candidate()}
            </span>
          </div>
        </div>
      </div>

      <div className="drq-sla-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-300">{m.admin_privacy_detail_sla_heading()}</span>
          <span className="font-bold text-white tabular-nums">{slaHeroText(detail, sla)}</span>
        </div>
        <div
          aria-label={m.admin_privacy_detail_sla_meter_aria({ percent: sla.percent })}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={sla.percent}
          className="drq-sla-meter mt-2"
          role="progressbar"
        >
          <div
            className={`drq-sla-meter__fill drq-sla-meter__fill--${sla.tone}`}
            style={{ width: `${Math.max(sla.percent, detail.status === 'cancelled' ? 0 : 4)}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <span>{m.admin_privacy_detail_deadline({ time: formatDateTime(detail.sla_deadline_at) })}</span>
          {detail.kind === 'export' && detail.status === 'completed' && (
            <span>
              {exportReady
                ? m.admin_privacy_export_until({ time: formatDateTime(detail.export_available_until) })
                : m.admin_privacy_export_expired()}
            </span>
          )}
        </div>
      </div>
    </section>
  )
}

export function RequestInfoSection({ detail }) {
  const isErasure = detail.kind === 'erasure'
  return (
    <section className="drq-detail-section">
      <h4 className="drq-detail-section__title">{m.admin_privacy_detail_section_request()}</h4>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={m.admin_privacy_detail_req_id()}>
          <CodeBadge code={detail.public_id} size="sm" />
        </Field>
        <Field label={m.admin_privacy_col_kind()}>
          <Tag color={isErasure ? 'red' : 'blue'} className="!m-0">{detail.kind_label}</Tag>
        </Field>
        <Field label={m.admin_privacy_col_created()}>{formatDateTime(detail.created_at)}</Field>
        <Field label={m.admin_privacy_detail_updated()}>{formatDateTime(detail.updated_at)}</Field>
      </dl>
      <div className="mt-3">
        <span className="text-xs font-medium text-slate-500">{m.admin_privacy_detail_user_note()}</span>
        <div className="drq-note-box">
          {detail.note || <span className="text-slate-400">{m.admin_privacy_no_note()}</span>}
        </div>
      </div>
    </section>
  )
}

export function AccountInfoSection({ account, accountRoute, origin }) {
  return (
    <section className="drq-detail-section">
      <div className="drq-detail-section__head">
        <h4 className="drq-detail-section__title">{m.admin_privacy_detail_section_account()}</h4>
        {accountRoute && (
          <Link
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-primary-hover)] hover:underline"
            state={{ origin }}
            to={accountRoute}
          >
            <span>{m.admin_privacy_detail_open_account()}</span>
            <ArrowRightOutlined aria-hidden />
          </Link>
        )}
      </div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label={m.admin_privacy_detail_full_name()}>
          {account.is_deleted ? m.admin_privacy_anonymous_name() : (account.full_name || m.admin_privacy_unnamed())}
        </Field>
        <Field label={m.admin_privacy_csv_email()}>
          <span className="break-all">{account.email}</span>
        </Field>
        <Field label={m.admin_privacy_detail_phone()}>{account.phone || '—'}</Field>
        <Field label={m.admin_privacy_detail_account_status()}>
          {ACCOUNT_STATUS_LABELS[account.status] || account.status}
          {account.is_deleted && <Tag className="!ml-2">{m.admin_privacy_deleted()}</Tag>}
        </Field>
        <Field label={m.admin_privacy_detail_email_verified()}>
          {account.email_verified ? m.admin_privacy_detail_verified() : m.admin_privacy_detail_unverified()}
        </Field>
        <Field label={m.admin_privacy_detail_oauth()}>
          {account.oauth_providers?.length
            ? account.oauth_providers.join(', ')
            : m.admin_privacy_detail_oauth_none()}
        </Field>
        <Field label={m.admin_privacy_detail_sessions()}>{formatNumber(account.active_session_count)}</Field>
        <Field label={m.admin_privacy_detail_joined()}>{formatDateTime(account.date_joined)}</Field>
        <Field label={m.admin_privacy_detail_last_login()}>
          {account.last_login ? formatDateTime(account.last_login) : m.admin_privacy_detail_never_logged_in()}
        </Field>
        {account.deleted_at && (
          <Field label={m.admin_privacy_detail_deleted_at()}>{formatDateTime(account.deleted_at)}</Field>
        )}
      </dl>
    </section>
  )
}

export function FootprintSection({ account, footprint, isErasure }) {
  return (
    <section className="drq-detail-section">
      <div className="drq-detail-section__head">
        <h4 className="drq-detail-section__title">{m.admin_privacy_detail_section_footprint()}</h4>
        <SafetyCertificateOutlined aria-hidden className="text-slate-400" />
      </div>
      {account.role === 'employer' ? (
        <dl className="drq-footprint-grid">
          <FootprintItem
            label={m.admin_privacy_detail_fp_company()}
            value={footprint.company_name || m.admin_privacy_detail_fp_company_none()}
          />
          <FootprintItem
            label={m.admin_privacy_detail_fp_company_role()}
            value={footprint.company_role_label
              ? `${footprint.company_role_label} (${m.admin_privacy_detail_fp_company_members({ count: formatNumber(footprint.company_member_count) })})`
              : '—'}
          />
          <FootprintItem label={m.admin_privacy_detail_fp_jobs()} value={formatNumber(footprint.jobs_posted_count)} />
          <FootprintItem label={m.admin_privacy_detail_fp_messages()} value={formatNumber(footprint.message_count)} />
          <FootprintItem label={m.admin_privacy_detail_sessions()} value={formatNumber(footprint.active_session_count)} />
        </dl>
      ) : (
        <dl className="drq-footprint-grid">
          <FootprintItem label={m.admin_privacy_detail_fp_cvs()} value={formatNumber(footprint.cv_count)} />
          <FootprintItem label={m.admin_privacy_detail_fp_apps()} value={formatNumber(footprint.application_count)} />
          <FootprintItem label={m.admin_privacy_detail_fp_messages()} value={formatNumber(footprint.message_count)} />
          <FootprintItem label={m.admin_privacy_detail_fp_saved()} value={formatNumber(footprint.saved_job_count)} />
          <FootprintItem label={m.admin_privacy_detail_fp_follows()} value={formatNumber(footprint.followed_company_count)} />
          <FootprintItem
            label={m.admin_privacy_detail_fp_profile()}
            value={footprint.has_profile
              ? m.admin_privacy_detail_fp_profile_yes()
              : m.admin_privacy_detail_fp_profile_no()}
          />
        </dl>
      )}
      <p className="drq-policy-note">
        {isErasure ? m.admin_privacy_detail_policy_erasure() : m.admin_privacy_detail_policy_export()}
      </p>
    </section>
  )
}
