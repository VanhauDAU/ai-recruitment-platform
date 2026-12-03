import { EllipsisVerticalIcon, PencilIcon, ShieldCheckIcon } from 'lucide-react'
import { NextActionLabel, recruiterActionHref, recruiterNextAction } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatClockTime, formatElapsed } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Avatar, Badge, IconButton, Menu, TextLink } from '@/shared/ui/core'
import { VERIFICATION_STATUS_TONES } from '../model/verification-query'

// Chuỗi dài (email, tên công ty) cắt một dòng, rê chuột xem đủ: ô bảng không nới theo chữ.
export function Caption({ className = 'text-fg-muted', title, children }) {
  return <div className={`truncate text-xs ${className}`} title={title}>{children}</div>
}

// Ảnh, tên (link mở trang chi tiết) và email; `meta` thêm một dòng phụ.
export function Identity({ row, meta, to, state }) {
  const name = row.full_name || m.admin_account_list_no_name()
  return (
    <div className="flex min-w-0 max-w-60 items-center gap-3">
      <Avatar size="md" src={row.avatar_url || undefined} name={row.full_name || row.email} />
      <div className="min-w-0">
        <TextLink quiet to={to} state={state} className="block truncate font-medium" title={name}>{name}</TextLink>
        <Caption title={row.email}>{row.email}</Caption>
        {meta && <Caption title={meta}>{meta}</Caption>}
      </div>
    </div>
  )
}

export function DateCell({ value, empty }) {
  if (!value) return <Caption>{empty}</Caption>
  return (
    <div className="tabular-nums">
      <div className="text-sm">{formatDate(value)}</div>
      <Caption>{formatClockTime(value)}</Caption>
    </div>
  )
}

// Bấm dòng đã mở trang chi tiết; còn lại các thao tác phụ trong menu "…".
export function RowActions({ row, onEdit, onSecurity, canEdit, canManageSecurity }) {
  const items = [
    canEdit(row) && { key: 'edit', icon: <PencilIcon aria-hidden />, label: m.admin_account_list_edit(), onSelect: () => onEdit(row) },
    canManageSecurity(row) && { key: 'security', icon: <ShieldCheckIcon aria-hidden />, label: m.admin_account_list_security(), onSelect: () => onSecurity(row) },
  ].filter(Boolean)
  if (!items.length) return null
  return (
    <Menu
      items={items}
      trigger={<IconButton size="sm" label={m.admin_account_list_more()}><EllipsisVerticalIcon aria-hidden /></IconButton>}
    />
  )
}

export function NextActionCell({ row, originState }) {
  const action = recruiterNextAction(row)
  if (!action || action.tone === 'none') return <Caption>{m.admin_next_none()}</Caption>
  return (
    <div className="grid max-w-44 justify-items-start gap-1">
      <NextActionLabel action={action} />
      {action.cta && (
        <TextLink className="text-xs font-semibold" state={originState} to={recruiterActionHref(row.public_id, action.cta)}>
          {action.cta.label}
        </TextLink>
      )}
    </div>
  )
}

export function VerificationCell({ verification }) {
  const status = verification?.status || 'draft'
  const waiting = ['pending', 'in_review'].includes(status) && verification?.submitted_at
  return (
    <div className="grid justify-items-start gap-1">
      <Badge tone={VERIFICATION_STATUS_TONES[status]}>{verification?.status_label || m.admin_recruiter_not_submitted()}</Badge>
      <Caption>
        {waiting
          ? m.admin_verify_queue_waiting({ elapsed: formatElapsed(verification.submitted_at) })
          : status === 'approved'
            ? m.admin_recruiter_list_verification_ready()
            : m.admin_verify_queue_missing_steps({ count: verification?.missing_step_count ?? 10 })}
      </Caption>
    </div>
  )
}

export function CompanyCell({ company }) {
  if (!company) return <Caption>{m.admin_verify_queue_no_company()}</Caption>
  return (
    <div className="min-w-0 max-w-48">
      <div className="truncate text-sm font-medium" title={company.name}>{company.name}</div>
      <Caption>
        <span translate="no">{company.tax_code ? m.admin_verify_queue_tax({ code: company.tax_code }) : m.admin_verify_queue_no_tax()}</span>
      </Caption>
    </div>
  )
}
