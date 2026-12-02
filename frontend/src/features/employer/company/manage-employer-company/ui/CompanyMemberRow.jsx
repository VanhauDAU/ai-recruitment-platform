import { ArrowRightLeftIcon, CrownIcon, EllipsisIcon, SendIcon, Trash2Icon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Avatar, Badge, IconButton, Menu } from '@/shared/ui/core'

const VERIFICATION_TONES = {
  approved: 'success',
  pending: 'progress',
  in_review: 'progress',
  changes_requested: 'warning',
  rejected: 'danger',
  revoked: 'danger',
}

const STATS = [
  ['active_job_count', m.employer_company_member_stat_active_jobs],
  ['unanswered_application_count', m.employer_company_member_stat_unanswered],
  ['open_campaign_count', m.employer_company_member_stat_campaigns],
]

function activity(member) {
  const stats = STATS.filter(([field]) => member[field] > 0).map(([field, label]) => `${member[field]} ${label({ count: member[field] })}`)
  return stats.length ? stats.join(' · ') : m.employer_company_member_no_activity()
}

/**
 * Một thành viên trong danh sách của quản lý công ty: định danh, vai trò, xác thực, hoạt động
 * tuyển dụng và menu thao tác (chuyển quyền, giao tin, gỡ). Quyền biên tập trang chỉ hiện nhãn;
 * cấp/thu hồi ở tab "Người biên tập" của trang công ty.
 */
export default function CompanyMemberRow({ member, busy, onTransfer, onHandover, onRemove }) {
  const manager = member.role === 'manager'
  const holdsWork = member.job_count > 0 || member.open_campaign_count > 0
  const blocked = member.removal_blockers.length > 0
  const handover = {
    key: 'handover',
    icon: <SendIcon aria-hidden />,
    label: m.employer_company_member_handover(),
    description: holdsWork ? undefined : m.employer_company_member_no_jobs(),
    disabled: !holdsWork,
    onSelect: () => onHandover(member),
  }
  const items = manager ? (holdsWork ? [handover] : []) : [
    {
      key: 'transfer',
      icon: <ArrowRightLeftIcon aria-hidden />,
      label: m.employer_company_member_transfer(),
      description: member.can_transfer ? undefined : m.employer_company_member_transfer_verified_only(),
      disabled: !member.can_transfer,
      onSelect: () => onTransfer(member),
    },
    handover,
    { type: 'separator' },
    {
      key: 'remove',
      icon: <Trash2Icon aria-hidden />,
      label: m.employer_company_member_remove(),
      description: blocked ? m.employer_company_member_remove_blocked({ blockers: member.removal_blockers.join(', ') }) : undefined,
      danger: true,
      disabled: blocked,
      onSelect: () => onRemove(member),
    },
  ]
  const contact = [member.position_title, member.email_masked, member.phone_masked].filter(Boolean).join(' · ')

  return (
    <li className="flex min-w-0 items-start gap-3 border-t border-line px-4 py-3 first:border-t-0 sm:px-5">
      <Avatar src={member.avatar_url || undefined} name={member.display_name} size="lg" />
      <div className="grid min-w-0 flex-1 gap-1 text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <strong className="truncate font-semibold text-fg">{member.display_name}</strong>
          {member.is_me && <Badge tone="info">{m.employer_company_member_me()}</Badge>}
          <Badge tone={manager ? 'brand' : 'neutral'} icon={manager ? <CrownIcon aria-hidden /> : null}>{member.role_label}</Badge>
          <Badge tone={VERIFICATION_TONES[member.verification_status] || 'neutral'} variant="outline">{member.verification_label}</Badge>
          {member.page_editor_grant_id && <Badge tone="info" variant="outline">{m.employer_company_member_editor_tag()}</Badge>}
          {member.has_compliance_hold && <Badge tone="danger">{m.employer_company_member_compliance_hold()}</Badge>}
        </div>
        {contact && <p className="m-0 truncate text-fg-muted">{contact}</p>}
        <p className="m-0 text-xs text-fg-subtle">
          {member.joined_at && `${m.employer_company_member_joined({ date: formatDateTime(member.joined_at) })}${member.approved_by_name ? ` · ${m.employer_company_member_approved_by({ name: member.approved_by_name })}` : ''} · `}
          {activity(member)}
        </p>
      </div>
      {items.length > 0 && (
        <Menu
          width={280}
          trigger={(
            <IconButton label={m.employer_company_member_manage_label({ name: member.display_name })} disabled={busy}>
              <EllipsisIcon aria-hidden />
            </IconButton>
          )}
          items={items}
        />
      )}
    </li>
  )
}
