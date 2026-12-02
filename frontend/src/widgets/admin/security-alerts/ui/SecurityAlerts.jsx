import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, Siren, XCircle } from 'lucide-react'
import {
  ALERT_SEVERITY_TONES,
  ALERT_STATUS_TONES,
  getSecurityAlert,
  getSecurityAlerts,
  getSecurityAlertSummary,
  securityAlertKeys,
  securityAlertRuleLabel,
  securityAlertSeverityLabel,
  securityAlertStatusLabel,
} from '@/entities/system/security-alert'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Page, PageHeader, Panel, StatTiles } from '@/shared/ui/layout'
import SecurityAlertSheet from './SecurityAlertSheet'
import './security-alerts.css'

const PAGE_SIZE = 20
const DEFAULT_STATUS = 'active'
const TILES = [
  ['active', m.admin_alerts_tile_active, <ShieldAlert key="i" aria-hidden />],
  ['open', m.admin_alerts_status_open, <AlertTriangle key="i" aria-hidden />],
  ['acknowledged', m.admin_alerts_status_acknowledged, <Siren key="i" aria-hidden />],
  ['resolved', m.admin_alerts_status_resolved, <CheckCircle2 key="i" aria-hidden />],
  ['false_positive', m.admin_alerts_status_false_positive, <XCircle key="i" aria-hidden />],
  ['incident', m.admin_alerts_tile_incident, <ShieldCheck key="i" aria-hidden />],
  ['all', m.admin_alerts_tile_all, <ShieldAlert key="i" aria-hidden />],
]

const COLUMNS = [
  {
    key: 'rule',
    title: m.admin_alerts_col_alert(),
    sortField: 'rule',
    card: 'title',
    minWidth: 220,
    render: (alert) => (
      <div>
        <div className="font-medium">{securityAlertRuleLabel(alert.rule)}</div>
        <Badge tone={ALERT_SEVERITY_TONES[alert.severity]} size="sm">{securityAlertSeverityLabel(alert.severity)}</Badge>
      </div>
    ),
  },
  {
    key: 'subject',
    title: m.admin_alerts_col_subject(),
    render: (alert) => (
      <div>
        {alert.user_email && <div>{alert.user_email}</div>}
        <div className="alerts-mono">{alert.ip || '—'}</div>
      </div>
    ),
  },
  { key: 'occurrences', title: m.admin_alerts_col_occurrences(), sortField: 'occurrences', align: 'right', render: (alert) => formatNumber(alert.occurrences) },
  { key: 'last_seen_at', title: m.admin_alerts_col_last_seen(), sortField: 'last_seen_at', minWidth: 150, render: (alert) => formatDateTime(alert.last_seen_at) },
  {
    key: 'status',
    title: m.admin_alerts_col_status(),
    render: (alert) => <Badge tone={ALERT_STATUS_TONES[alert.status]}>{securityAlertStatusLabel(alert.status)}</Badge>,
  },
]

/** Danh sách cảnh báo; `?alert=<id>` (link trong tin Telegram) mở thẳng chi tiết. */
export default function SecurityAlerts() {
  const list = useListParams({ keys: ['status', 'ordering', 'alert'], searchKey: null })
  const status = list.filters.status || DEFAULT_STATUS
  const params = { page: list.page, status: status === 'all' ? '' : status, ordering: list.filters.ordering }
  const query = useQuery({
    queryKey: securityAlertKeys.list(params),
    queryFn: ({ signal }) => getSecurityAlerts({ ...params, signal }),
    placeholderData: keepPreviousData,
  })
  const summary = useQuery({ queryKey: securityAlertKeys.summary, queryFn: ({ signal }) => getSecurityAlertSummary({ signal }) })
  const selectedId = list.filters.alert
  const detail = useQuery({
    queryKey: securityAlertKeys.detail(selectedId),
    queryFn: ({ signal }) => getSecurityAlert(selectedId, { signal }),
    enabled: Boolean(selectedId),
  })
  // Giữ trang hiện tại khi mở/đóng chi tiết.
  const select = (alert) => list.set({ alert: alert ? alert.id : '', page: list.page })

  const table = (rows) => (
    <DataTable
      columns={COLUMNS}
      rows={rows}
      rowKey="id"
      loading={query.isPending}
      ordering={list.filters.ordering}
      onOrderingChange={list.setOrdering}
      onRowClick={select}
      activeKey={selectedId ? Number(selectedId) : undefined}
      caption={m.admin_alerts_title()}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Page>
      <PageHeader title={m.admin_alerts_title()} description={m.admin_alerts_subtitle()} />
      <StatTiles
        ariaLabel={m.admin_alerts_tiles_aria()}
        value={status}
        onChange={(next) => list.set({ status: next === DEFAULT_STATUS ? '' : next })}
        items={TILES.map(([key, label, icon]) => ({
          key,
          value: key,
          label: label(),
          icon,
          count: summary.data ? formatNumber(key === 'all' ? summary.data.total : summary.data[key]) : undefined,
        }))}
      />
      <Panel flush>
        <QueryState
          query={query}
          skeleton={table([])}
          errorTitle={m.admin_alerts_load_error()}
          empty={<EmptyState icon={<ShieldCheck />} title={m.admin_alerts_empty()} />}
        >
          {(page) => table(page.results)}
        </QueryState>
        {query.data?.count > PAGE_SIZE && (
          <div className="alerts-footer">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
      <SecurityAlertSheet alert={selectedId ? detail.data : null} onClose={() => select(null)} />
    </Page>
  )
}
