import { recruiterVerificationMeta } from '@/entities/company/admin-company'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { Avatar, Badge, Button, Tooltip } from '@/shared/ui/core'
import CodeBadge from '@/shared/ui/code-badge/CodeBadge'

const count = (value) => formatNumber(Number(value) || 0)

function companyIdentity(company, onOpen) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Avatar variant="logo" size="lg" src={company.logo_url || undefined} name={company.company_name} />
      <div className="grid min-w-0 gap-0.5">
        <button type="button" className="truncate text-left font-semibold text-fg hover:text-brand-strong" onClick={() => onOpen(company)}>
          {company.company_name}
        </button>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fg-muted">
          <CodeBadge code={company.code} />
          {company.tax_code && <span>{m.admin_company_list_tax_code({ code: company.tax_code })}</span>}
          {company.business_type_label && <span>{company.business_type_label}</span>}
        </div>
        {company.trade_name && company.trade_name !== company.company_name && (
          <span className="truncate text-xs text-fg-muted">{company.trade_name}</span>
        )}
      </div>
    </div>
  )
}

function ownerCell(company) {
  const owners = company.owners || []
  const owner = owners[0]
  return (
    <div className="grid justify-items-start gap-0.5">
      <span className="max-w-full truncate text-sm font-medium">
        {owner?.full_name || owner?.email || <span className="text-fg-muted">{m.admin_company_list_no_owner()}</span>}
      </span>
      <span className="text-xs text-fg-muted">
        {m.admin_company_list_roles({ owners: count(company.owner_count), members: count(company.member_count) })}
      </span>
      {owners.length > 1 && (
        <Tooltip content={owners.slice(1).map((item) => item.full_name || item.email).join(', ')}>
          <span tabIndex={0} className="cursor-help text-xs text-fg-muted underline decoration-dotted">
            {m.admin_company_list_more_owners({ count: owners.length - 1 })}
          </span>
        </Tooltip>
      )}
      {company.owner_count !== 1 && <Badge tone="warning">{m.admin_company_list_owner_review()}</Badge>}
    </div>
  )
}

function recruiterCell(company) {
  const verification = Object.entries(company.recruiter_verification_summary || {}).filter(([, value]) => value > 0)
  return (
    <div className="grid justify-items-start gap-1">
      <strong className="text-sm">{m.admin_company_list_recruiter_count({ count: count(company.recruiter_count) })}</strong>
      {verification.length ? (
        <div className="flex flex-wrap gap-1">
          {verification.map(([status, value]) => {
            const meta = recruiterVerificationMeta(status)
            return <Badge key={status} tone={meta.tone}>{meta.label} · {value}</Badge>
          })}
        </div>
      ) : <span className="text-xs text-fg-muted">{m.admin_company_list_no_recruiters()}</span>}
    </div>
  )
}

/** Cột của danh bạ công ty; `sortField` là field `ordering` máy chủ nhận. */
export function companyColumns({ onOpen, onOpenUpdates }) {
  return [
    {
      key: 'company',
      title: m.admin_company_list_col_company(),
      sortField: 'company_name',
      card: 'title',
      minWidth: 280,
      render: (company) => companyIdentity(company, onOpen),
    },
    { key: 'owner', hideBelow: 'md', title: m.admin_company_list_col_owner(), sortField: 'owner_count', minWidth: 180, render: ownerCell },
    { key: 'recruiters', title: m.admin_company_list_col_recruiters(), sortField: 'recruiter_count', minWidth: 200, render: recruiterCell },
    {
      key: 'updates',
      title: m.admin_company_list_col_updates(),
      sortField: 'pending_update_count',
      render: (company) => (company.pending_update_count > 0 ? (
        <Button size="sm" variant="link" danger onClick={() => onOpenUpdates(company)} title={m.admin_company_list_open_updates()}>
          {m.admin_company_list_pending_updates({ count: count(company.pending_update_count) })}
        </Button>
      ) : <span className="text-xs text-fg-muted">{m.admin_company_list_no_updates()}</span>),
    },
    {
      key: 'updated_at',
      title: m.admin_company_list_col_updated(),
      sortField: 'updated_at',
      render: (company) => (company.updated_at ? (
        <div className="grid text-sm">
          <span>{formatDate(company.updated_at)}</span>
          <span className="text-xs text-fg-muted">{formatClockTime(company.updated_at)}</span>
        </div>
      ) : <span className="text-xs text-fg-muted">{m.admin_company_list_not_updated()}</span>),
    },
  ]
}
