import { useQuery } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { emailDeliveryKeys, getEmailDeliveryOverview } from '@/entities/system/email-delivery'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Badge, EmptyState, Progress, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import './email-delivery.css'

const STATUSES = [
  ['sent', m.admin_email_status_sent, 'success', 'var(--ds-success)'],
  ['deferred', m.admin_email_status_deferred, 'warning', 'var(--ds-warning)'],
  ['skipped', m.admin_email_status_skipped, 'neutral', 'var(--ds-fg-subtle)'],
  ['failed', m.admin_email_status_failed, 'danger', 'var(--ds-danger)'],
]
const STATUS = Object.fromEntries(STATUSES.map(([key, label, tone]) => [key, { label, tone }]))
const PRIORITY = {
  critical: { label: m.admin_email_priority_critical, tone: 'danger' },
  transactional: { label: m.admin_email_priority_transactional, tone: 'info' },
  bulk: { label: m.admin_email_priority_bulk, tone: 'neutral' },
}
// Mã lý do server ghi vào cột lỗi khi hoãn/bỏ qua; lỗi gửi thật giữ nguyên thông báo SMTP.
const REASONS = {
  daily_budget: m.admin_email_reason_daily_budget,
  provider_quota_paused: m.admin_email_reason_provider_paused,
  reserved_domain: m.admin_email_reason_reserved_domain,
}
const count = (value) => formatNumber(value, { fallback: '0' })
const badge = (map, key) => (map[key] ? <Badge tone={map[key].tone}>{map[key].label()}</Badge> : key)

const KIND_COLUMNS = [
  { key: 'label', title: m.admin_email_col_kind(), card: 'title' },
  { key: 'priority', title: m.admin_email_col_priority(), render: (row) => badge(PRIORITY, row.priority) },
  ...STATUSES.map(([key, label]) => ({ key, title: label(), align: 'right', render: (row) => count(row[key]) })),
]
const PROBLEM_COLUMNS = [
  { key: 'created_at', title: m.admin_email_col_time(), render: (row) => formatDateTime(row.created_at) },
  { key: 'label', title: m.admin_email_col_kind(), card: 'title' },
  { key: 'status', title: m.admin_email_col_status(), render: (row) => badge(STATUS, row.status) },
  { key: 'recipient_domain', title: m.admin_email_col_domain(), hideBelow: 'md', render: (row) => row.recipient_domain || '—' },
  { key: 'error', title: m.admin_email_col_error(), render: (row) => <span className="ed-error">{REASONS[row.error]?.() ?? row.error}</span> },
]

function budgetTone(used, budget) {
  if (!budget) return 'success'
  if (used >= budget * 0.9) return 'danger'
  return used >= budget * 0.6 ? 'warning' : 'success'
}

function Card({ label, value, hint, alert = false, children, className = '' }) {
  return (
    <div className={`ed-card ${alert ? 'ed-card--alert' : ''} ${className}`}>
      <span className="ed-card__label">{label}</span>
      <span className="ed-card__value">{value}</span>
      {children}
      {hint && <span className="ed-card__hint">{hint}</span>}
    </div>
  )
}

function Overview({ data }) {
  const { budget, sent_24h: sent, last_24h: last, limits } = data
  const trend = data.days.map((day) => ({ ...day, label: day.date.slice(5).split('-').reverse().join('/') }))
  return (
    <div className="grid gap-4">
      {data.provider_paused && <Alert tone="danger" title={m.admin_email_provider_paused()} />}
      <div className="ed-top">
        <Card
          className="ed-card--budget"
          label={m.admin_email_budget_label()}
          value={<>{count(sent)}<small>/{budget ? count(budget) : m.admin_email_budget_unlimited()}</small></>}
          hint={budget ? m.admin_email_budget_hint({ bulk: count(limits.bulk), transactional: count(limits.transactional) }) : null}
        >
          {budget > 0 && (
            <Progress value={(sent / budget) * 100} tone={budgetTone(sent, budget)} label={m.admin_email_budget_progress()} />
          )}
        </Card>
        <Card label={m.admin_email_deferred_24h()} value={count(last.deferred)} hint={m.admin_email_deferred_hint()} />
        <Card label={m.admin_email_skipped_24h()} value={count(last.skipped)} hint={m.admin_email_skipped_hint()} />
        <Card label={m.admin_email_failed_24h()} value={count(last.failed)} alert={last.failed > 0} />
      </div>
      <Panel title={m.admin_email_trend()}>
        <div className="ed-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} width={32} />
              <Tooltip />
              <Legend itemSorter={null} />
              {STATUSES.map(([key, label, , color]) => (
                <Bar key={key} dataKey={key} name={label()} stackId="status" fill={color} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>
      <Panel title={m.admin_email_by_kind()}>
        {data.kinds.length ? (
          <div className="ed-table">
            <DataTable columns={KIND_COLUMNS} rows={data.kinds} rowKey={(row) => `${row.kind}:${row.priority}`} />
          </div>
        ) : <EmptyState compact icon={<MailCheck />} title={m.admin_email_no_data()} />}
      </Panel>
      <Panel title={m.admin_email_recent_problems()}>
        {data.recent_problems.length ? (
          <div className="ed-table">
            <DataTable columns={PROBLEM_COLUMNS} rows={data.recent_problems} rowKey={(row) => row.id} />
          </div>
        ) : <EmptyState compact icon={<MailCheck />} title={m.admin_email_no_problems()} />}
      </Panel>
    </div>
  )
}

/** Trang Email (superuser): ngân sách 24 giờ qua, 7 ngày theo trạng thái/loại, lỗi gần nhất. */
export default function EmailDeliveryOverview() {
  const query = useQuery({
    queryKey: emailDeliveryKeys.overview,
    queryFn: ({ signal }) => getEmailDeliveryOverview({ signal }),
    refetchInterval: 60_000,
  })
  return (
    <QueryState query={query} errorTitle={m.admin_email_load_failed()}>
      {(data) => <Overview data={data} />}
    </QueryState>
  )
}
