import { Link2Icon, UserIcon } from 'lucide-react'
import { AccountActivityTimeline, ACCOUNT_STATUS_LABELS } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'
import { Avatar, Badge, Button, DescriptionList, StatusDot, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import {
  desiredPositionText,
  experienceText,
  jobSearchStatus,
  locationText,
  relocateText,
  salaryText,
  specializationsText,
  workTypeLabel,
} from '../model/candidate-profile'
import AccountResourceTable from './AccountResourceTable'

const LINKS = [
  ['portfolio_url', 'Portfolio'],
  ['github_url', 'GitHub'],
  ['linkedin_url', 'LinkedIn'],
]
const RECENT_ROWS = 5

const orEmpty = (value) => value || <span className="text-fg-faint">{m.admin_candidate_not_updated()}</span>

function ProfileLinks({ profile }) {
  const links = LINKS.filter(([key]) => profile[key])
  if (!links.length) return orEmpty('')
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1">
      {links.map(([key, label]) => (
        <TextLink key={key} href={profile[key]} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1.5">
          <Link2Icon aria-hidden className="size-3.5 shrink-0" />
          {label}
        </TextLink>
      ))}
    </span>
  )
}

/** Hồ sơ nghề nghiệp gọn: ảnh, tiêu đề, trạng thái tìm việc và các trường NTD hay hỏi nhất. */
function CareerSummary({ account, profile }) {
  const status = jobSearchStatus(profile.job_search_status)
  const summary = profile.career_objective || profile.bio
  return (
    <div className="grid gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <Avatar size="xl" src={account.avatar_url || undefined} name={account.full_name || account.email} icon={<UserIcon />} />
        <div className="grid min-w-0 gap-1">
          <p className="m-0 text-base font-semibold [overflow-wrap:anywhere]">
            {profile.headline || profile.current_position || m.admin_candidate_no_headline()}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {status && <Badge tone={status.tone}>{status.label}</Badge>}
            <StatusDot tone={profile.job_preferences_configured ? 'success' : 'neutral'}>
              {profile.job_preferences_configured ? m.admin_candidate_preferences_set() : m.admin_candidate_preferences_unset()}
            </StatusDot>
          </div>
        </div>
      </div>
      <DescriptionList
        className="grid-cols-[repeat(auto-fill,minmax(200px,1fr))]"
        items={[
          { key: 'current', label: m.admin_candidate_field_current_position(), value: orEmpty(profile.current_position) },
          { key: 'experience', label: m.admin_candidate_field_experience(), value: orEmpty(experienceText(profile)) },
          { key: 'education', label: m.admin_candidate_field_education(), value: orEmpty(profile.education_level) },
          { key: 'desired', label: m.admin_candidate_field_desired_position(), value: orEmpty(desiredPositionText(profile) || specializationsText(profile)) },
          { key: 'salary', label: m.admin_candidate_field_salary(), value: orEmpty(salaryText(profile)) },
          { key: 'location', label: m.admin_candidate_field_location(), value: orEmpty(locationText(profile)) },
          { key: 'work_type', label: m.admin_candidate_field_work_type(), value: orEmpty(workTypeLabel(profile.preferred_work_type)) },
          { key: 'relocate', label: m.admin_candidate_field_relocate(), value: orEmpty(relocateText(profile.job_preference?.willing_to_relocate)) },
          { key: 'links', label: m.admin_candidate_field_links(), value: <ProfileLinks profile={profile} />, full: true },
        ]}
      />
      {summary && (
        <section className="grid gap-1.5 border-t border-line pt-3">
          <h3 className="m-0 text-xs font-bold uppercase tracking-wide text-fg-muted">
            {profile.career_objective ? m.admin_candidate_field_objective() : m.admin_candidate_field_bio()}
          </h3>
          <p className="m-0 line-clamp-4 whitespace-pre-line text-sm text-fg [overflow-wrap:anywhere]">{summary}</p>
        </section>
      )}
    </div>
  )
}

// Email và số điện thoại đã ở đầu trang; khối này giữ các dữ kiện đăng nhập và vòng đời tài khoản.
function AccountFacts({ account }) {
  const transition = account.status_enforcement?.last_transition
  return (
    <DescriptionList
      layout="inline"
      items={[
        {
          key: 'email_verified',
          label: m.admin_candidate_fact_email_status(),
          value: (
            <StatusDot tone={account.email_verified ? 'success' : 'warning'}>
              {account.email_verified ? m.admin_recruiter_verified() : m.admin_recruiter_unverified()}
            </StatusDot>
          ),
        },
        {
          key: 'password',
          label: m.admin_candidate_fact_password(),
          value: account.has_usable_password ? m.admin_candidate_password_set() : m.admin_candidate_password_unset(),
        },
        {
          key: 'last_login',
          label: m.admin_recruiter_last_login(),
          value: formatDateTime(account.last_login, { fallback: m.admin_recruiter_never_signed_in() }),
        },
        {
          key: 'last_activity',
          label: m.admin_recruiter_last_activity(),
          value: formatDateTime(account.last_activity_at, { fallback: m.admin_account_list_never_active() }),
        },
        transition && {
          key: 'transition',
          label: m.admin_candidate_fact_status_change(),
          value: (
            <span className="grid gap-0.5">
              {m.admin_candidate_status_change({
                status: ACCOUNT_STATUS_LABELS[transition.after_status] || transition.after_status,
                date: formatDateTime(transition.created_at),
              })}
              {transition.reason && <span className="text-xs text-fg-muted [overflow-wrap:anywhere]">{transition.reason}</span>}
            </span>
          ),
        },
        { key: 'joined', label: m.admin_candidate_fact_joined(), value: formatDateTime(account.date_joined) },
        { key: 'updated', label: m.admin_candidate_fact_updated(), value: formatDateTime(account.updated_at) },
        { key: 'id', label: m.admin_candidate_fact_id(), value: <CodeBadge code={account.public_id} /> },
      ]}
    />
  )
}

function RecentPanel({ title, count, tab, resource, empty, publicId, onOpenTab }) {
  return (
    <Panel
      flush
      title={title}
      actions={count > 0 && (
        <Button size="sm" variant="link" onClick={() => onOpenTab(tab)}>
          {m.admin_candidate_view_all({ count: formatNumber(count) })}
        </Button>
      )}
    >
      {count > 0
        ? <AccountResourceTable publicId={publicId} resource={resource} limit={RECENT_ROWS} />
        : <p className="m-0 px-4 py-3 text-sm text-fg-faint">{empty}</p>}
    </Panel>
  )
}

/**
 * "Tổng quan" của ứng viên: hồ sơ nghề nghiệp, CV và đơn ứng tuyển gần đây ở cột chính; tài khoản và
 * hoạt động gần đây ở cột bên. Hồ sơ lấy từ `account.profile` (đã che dữ liệu nhạy cảm).
 */
export default function CandidateOverview({ account, onOpenTab }) {
  const profile = account.profile || {}
  const counts = account.section_counts || {}
  const recent = { publicId: account.public_id, onOpenTab }
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]">
      <div className="grid min-w-0 gap-4">
        <Panel
          title={m.admin_candidate_career_title()}
          actions={<Button size="sm" variant="link" onClick={() => onOpenTab('profile')}>{m.admin_candidate_view_profile()}</Button>}
        >
          <CareerSummary account={account} profile={profile} />
        </Panel>
        <RecentPanel
          {...recent}
          title={m.admin_candidate_recent_cvs()}
          count={counts.cvs}
          tab="cvs"
          resource="cvs"
          empty={m.admin_candidate_no_cvs()}
        />
        <RecentPanel
          {...recent}
          title={m.admin_candidate_recent_applications()}
          count={counts.applications}
          tab="applications"
          resource="applications"
          empty={m.admin_candidate_no_applications()}
        />
      </div>
      <div className="grid min-w-0 gap-4">
        <Panel title={m.admin_candidate_account_title()}>
          <AccountFacts account={account} />
        </Panel>
        <Panel
          title={m.admin_recruiter_recent_activity()}
          actions={(
            <Button size="sm" variant="link" onClick={() => onOpenTab('activity')}>
              {m.admin_recruiter_view_all_activity()}
            </Button>
          )}
        >
          <AccountActivityTimeline compact publicId={account.public_id} />
        </Panel>
      </div>
    </div>
  )
}
