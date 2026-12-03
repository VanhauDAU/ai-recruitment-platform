import { ArrowRightIcon, DownloadIcon, Trash2Icon } from 'lucide-react'
import { ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Badge, DescriptionList, Progress, TextLink } from '@/shared/ui/core'
import { computeSlaState, isExportActive, STATUS_TONES } from '../model/data-request-filters'

const subjectName = (account) => (account.is_deleted
  ? m.admin_privacy_anonymous_name()
  : (account.full_name || m.admin_privacy_unnamed()))
const roleLabel = (account) => (account.role === 'employer' ? m.admin_privacy_role_employer() : m.admin_privacy_role_candidate())

/** Một mục trong Sheet chi tiết: tiêu đề nhỏ + nội dung, ngăn cách bằng khoảng trắng thay vì khung lồng nhau. */
export function DetailSection({ title, actions, children }) {
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

export function NoteBox({ children }) {
  return (
    <div className="whitespace-pre-wrap break-words rounded-lg bg-subtle px-3 py-2 text-sm">
      {children || <span className="text-fg-subtle">{m.admin_privacy_no_note()}</span>}
    </div>
  )
}

/** Tóm tắt đầu Sheet: loại, trạng thái, chủ thể và tiến độ so với hạn 72 giờ. */
export function DetailSummary({ detail, account }) {
  const sla = computeSlaState(detail)
  const KindIcon = detail.kind === 'erasure' ? Trash2Icon : DownloadIcon
  return (
    <section className="grid gap-3 rounded-lg border border-line bg-subtle p-4">
      <div className="grid gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <KindIcon aria-hidden className="size-4 text-fg-muted" />
          <span className="font-semibold">{detail.kind_label}</span>
          <Badge tone={STATUS_TONES[detail.status]}>{detail.status_label}</Badge>
        </div>
        <p className="m-0 break-all text-sm text-fg-muted">{subjectName(account)} · {account.email}</p>
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          <CodeBadge code={account.public_id} />
          <span>{roleLabel(account)}</span>
        </div>
      </div>
      <div className="grid gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-fg-muted">{m.admin_privacy_detail_sla_heading()}</span>
          <span className="font-semibold tabular-nums">{sla.text || detail.status_label}</span>
        </div>
        <Progress
          value={sla.percent}
          tone={sla.tone === 'neutral' ? 'brand' : sla.tone}
          label={m.admin_privacy_detail_sla_meter_aria({ percent: sla.percent })}
        />
        <div className="flex flex-wrap justify-between gap-2 text-xs text-fg-muted">
          <span>{m.admin_privacy_detail_deadline({ time: formatDateTime(detail.sla_deadline_at) })}</span>
          {detail.kind === 'export' && detail.status === 'completed' && (
            <span>
              {isExportActive(detail)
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
  return (
    <DetailSection title={m.admin_privacy_detail_section_request()}>
      <DescriptionList
        columns={2}
        items={[
          { key: 'id', label: m.admin_privacy_detail_req_id(), value: <CodeBadge code={detail.public_id} /> },
          { key: 'kind', label: m.admin_privacy_col_kind(), value: <Badge tone={detail.kind === 'erasure' ? 'danger' : 'info'}>{detail.kind_label}</Badge> },
          { key: 'created', label: m.admin_privacy_col_created(), value: formatDateTime(detail.created_at) },
          { key: 'updated', label: m.admin_privacy_detail_updated(), value: formatDateTime(detail.updated_at) },
          { key: 'note', label: m.admin_privacy_detail_user_note(), value: <NoteBox>{detail.note}</NoteBox>, full: true },
        ]}
      />
    </DetailSection>
  )
}

export function AccountInfoSection({ account, accountRoute, origin }) {
  return (
    <DetailSection
      title={m.admin_privacy_detail_section_account()}
      actions={accountRoute && (
        <TextLink to={accountRoute} state={{ origin }} className="inline-flex items-center gap-1 text-sm">
          {m.admin_privacy_detail_open_account()}
          <ArrowRightIcon aria-hidden className="size-3.5" />
        </TextLink>
      )}
    >
      <DescriptionList
        columns={2}
        emptyValue="—"
        items={[
          { key: 'name', label: m.admin_privacy_detail_full_name(), value: subjectName(account) },
          { key: 'email', label: m.admin_privacy_csv_email(), value: account.email },
          { key: 'phone', label: m.admin_privacy_detail_phone(), value: account.phone },
          {
            key: 'status',
            label: m.admin_privacy_detail_account_status(),
            value: (
              <span className="inline-flex flex-wrap items-center gap-2">
                {ACCOUNT_STATUS_LABELS[account.status] || account.status}
                {account.is_deleted && <Badge>{m.admin_privacy_deleted()}</Badge>}
              </span>
            ),
          },
          {
            key: 'verified',
            label: m.admin_privacy_detail_email_verified(),
            value: account.email_verified ? m.admin_privacy_detail_verified() : m.admin_privacy_detail_unverified(),
          },
          {
            key: 'oauth',
            label: m.admin_privacy_detail_oauth(),
            value: account.oauth_providers?.length ? account.oauth_providers.join(', ') : m.admin_privacy_detail_oauth_none(),
          },
          { key: 'sessions', label: m.admin_privacy_detail_sessions(), value: formatNumber(account.active_session_count) },
          { key: 'joined', label: m.admin_privacy_detail_joined(), value: formatDateTime(account.date_joined) },
          {
            key: 'last_login',
            label: m.admin_privacy_detail_last_login(),
            value: account.last_login ? formatDateTime(account.last_login) : m.admin_privacy_detail_never_logged_in(),
          },
          account.deleted_at && { key: 'deleted_at', label: m.admin_privacy_detail_deleted_at(), value: formatDateTime(account.deleted_at) },
        ]}
      />
    </DetailSection>
  )
}

function footprintItems(account, footprint) {
  if (account.role === 'employer') {
    return [
      [m.admin_privacy_detail_fp_company(), footprint.company_name || m.admin_privacy_detail_fp_company_none()],
      [
        m.admin_privacy_detail_fp_company_role(),
        footprint.company_role_label
          ? `${footprint.company_role_label} (${m.admin_privacy_detail_fp_company_members({ count: formatNumber(footprint.company_member_count) })})`
          : '—',
      ],
      [m.admin_privacy_detail_fp_jobs(), formatNumber(footprint.jobs_posted_count)],
      [m.admin_privacy_detail_fp_messages(), formatNumber(footprint.message_count)],
      [m.admin_privacy_detail_sessions(), formatNumber(footprint.active_session_count)],
    ]
  }
  return [
    [m.admin_privacy_detail_fp_cvs(), formatNumber(footprint.cv_count)],
    [m.admin_privacy_detail_fp_apps(), formatNumber(footprint.application_count)],
    [m.admin_privacy_detail_fp_messages(), formatNumber(footprint.message_count)],
    [m.admin_privacy_detail_fp_saved(), formatNumber(footprint.saved_job_count)],
    [m.admin_privacy_detail_fp_follows(), formatNumber(footprint.followed_company_count)],
    [
      m.admin_privacy_detail_fp_profile(),
      footprint.has_profile ? m.admin_privacy_detail_fp_profile_yes() : m.admin_privacy_detail_fp_profile_no(),
    ],
  ]
}

export function FootprintSection({ account, footprint, isErasure }) {
  return (
    <DetailSection title={m.admin_privacy_detail_section_footprint()}>
      <dl className="m-0 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {footprintItems(account, footprint).map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-lg border border-line px-3 py-2">
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="m-0 mt-0.5 break-words font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="m-0 border-l-2 border-brand pl-3 text-xs text-fg-muted">
        {isErasure ? m.admin_privacy_detail_policy_erasure() : m.admin_privacy_detail_policy_export()}
      </p>
    </DetailSection>
  )
}
