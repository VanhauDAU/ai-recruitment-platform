import { ClipboardListIcon, EllipsisVerticalIcon, EyeIcon, PencilIcon, ShieldCheckIcon } from 'lucide-react'
import { NextActionLabel, recruiterActionHref, recruiterNextAction } from '@/entities/account/admin-account'
import { m } from '@/shared/config/i18n'
import { formatClockTime, formatElapsed } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Avatar, Badge, Button, IconButton, Menu, TextLink } from '@/shared/ui/core'
import { VERIFICATION_STATUS_TONES } from '../model/verification-query'

export function Caption({ className = 'text-fg-muted', children }) {
  return <div className={`truncate text-xs ${className}`}>{children}</div>
}

// Ảnh, tên (mở xem nhanh) và email; `meta` thêm một dòng phụ.
export function Identity({ row, meta, onQuickView }) {
  const name = row.full_name || row.email
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar size="lg" src={row.avatar_url || undefined} name={name} />
      <div className="min-w-0">
        <button
          type="button"
          className="block max-w-full truncate text-left font-medium text-fg hover:text-brand-strong"
          aria-label={m.admin_account_list_quick_view_of({ name })}
          onClick={() => onQuickView(row)}
        >
          {row.full_name || m.admin_account_list_no_name()}
        </button>
        <Caption>{row.email}</Caption>
        {meta && <Caption>{meta}</Caption>}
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

export function RowActions({ row, onQuickView, onOpenDetail, onEdit, onSecurity, canEdit, canManageSecurity }) {
  const items = [
    canEdit(row) && { key: 'edit', icon: <PencilIcon aria-hidden />, label: m.admin_account_list_edit(), onSelect: () => onEdit(row) },
    canManageSecurity(row) && { key: 'security', icon: <ShieldCheckIcon aria-hidden />, label: m.admin_account_list_security(), onSelect: () => onSecurity(row) },
  ].filter(Boolean)
  return (
    <div className="flex items-center justify-end gap-1">
      <Button size="sm" icon={<EyeIcon aria-hidden />} onClick={() => onQuickView(row)}>{m.admin_account_list_quick_view()}</Button>
      <IconButton size="sm" label={m.admin_account_list_detail()} onClick={() => onOpenDetail(row)}>
        <ClipboardListIcon aria-hidden />
      </IconButton>
      {items.length > 0 && (
        <Menu
          items={items}
          trigger={<IconButton size="sm" label={m.admin_account_list_more()}><EllipsisVerticalIcon aria-hidden /></IconButton>}
        />
      )}
    </div>
  )
}

export function NextActionCell({ row, originState }) {
  const action = recruiterNextAction(row)
  if (!action || action.tone === 'none') return <Caption>Không có việc cần làm</Caption>
  return (
    <div className="grid justify-items-start gap-1">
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
      <Badge tone={VERIFICATION_STATUS_TONES[status]}>{verification?.status_label || 'Chưa nộp'}</Badge>
      <Caption>
        {waiting
          ? `Chờ ${formatElapsed(verification.submitted_at)}`
          : status === 'approved' ? 'Đủ điều kiện' : `${verification?.missing_step_count ?? 10} bước còn thiếu`}
      </Caption>
    </div>
  )
}

export function CompanyCell({ company }) {
  if (!company) return <Caption>Chưa liên kết công ty</Caption>
  return (
    <div className="min-w-0">
      <div className="truncate text-sm font-medium" title={company.name}>{company.name}</div>
      <Caption><span translate="no">{company.tax_code ? `MST ${company.tax_code}` : 'Chưa có MST'}</span></Caption>
    </div>
  )
}
