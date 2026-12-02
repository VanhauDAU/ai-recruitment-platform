import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ALERT_SEVERITY_TONES,
  getSecurityOverview,
  securityAlertKeys,
  securityAlertRuleLabel,
  securityAlertSeverityLabel,
} from '@/entities/system/security-alert'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, LinkButton, QueryState, TextLink } from '@/shared/ui/core'
import { Page, PageHeader, Panel } from '@/shared/ui/layout'
import './security-overview.css'

const POSTURE_LABELS = {
  cloudflare_access: m.admin_posture_cloudflare_access,
  admin_mfa_required: m.admin_posture_admin_mfa_required,
  admins_enrolled: m.admin_posture_admins_enrolled,
  superuser_count: m.admin_posture_superuser_count,
  ip_rules_enabled: m.admin_posture_ip_rules_enabled,
  telegram_alerts: m.admin_posture_telegram_alerts,
  upload_scanning: m.admin_posture_upload_scanning,
  new_device_email: m.admin_posture_new_device_email,
  debug_off: m.admin_posture_debug_off,
  password_breach_check: m.admin_posture_password_breach_check,
}
const SERIES = [
  ['login_failed', m.admin_overview_series_failed, '#d92d20'],
  ['throttle_blocked', m.admin_overview_series_throttled, '#f79009'],
  ['ip_blocked_request', m.admin_overview_series_blocked, '#7a5af8'],
  ['alerts', m.admin_overview_series_alerts, '#155eef'],
]
const ALERTS_URL = adminPath('/bao-mat/canh-bao')

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={tone === 'alert' ? 'so-kpi so-kpi--alert' : 'so-kpi'}>
      <div className="so-kpi__label">{label}</div>
      <div className="so-kpi__value">{formatNumber(value)}</div>
      {hint && <div className="so-kpi__hint">{hint}</div>}
    </div>
  )
}

function Overview({ data }) {
  const { kpis, alerts, sessions } = data
  const trend = data.trend.map((row) => ({ ...row, label: row.date.slice(5).split('-').reverse().join('/') }))
  return (
    <>
      <div className="so-kpis">
        <Kpi label={m.admin_overview_kpi_failed()} value={kpis.failed_logins_24h} hint={m.admin_overview_kpi_failed_week({ count: formatNumber(kpis.failed_logins_7d) })} />
        <Kpi label={m.admin_overview_kpi_alerts()} value={alerts.active} hint={m.admin_overview_kpi_alerts_urgent({ count: alerts.urgent })} tone={alerts.urgent ? 'alert' : undefined} />
        <Kpi label={m.admin_overview_kpi_blocked()} value={kpis.blocked_requests_24h} hint={m.admin_overview_kpi_ip_blocks({ count: kpis.active_ip_blocks })} />
        <Kpi label={m.admin_overview_kpi_sessions()} value={sessions.total} hint={m.admin_overview_kpi_sessions_admin({ count: sessions.admin.count })} />
        <Kpi label={m.admin_overview_kpi_pii()} value={kpis.pii_access_24h} hint={m.admin_overview_kpi_privacy({ count: kpis.privacy_overdue })} tone={kpis.privacy_overdue ? 'alert' : undefined} />
      </div>
      <div className="so-grid">
        <Panel title={m.admin_overview_trend()}>
          <div className="so-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} width={32} />
                <Tooltip />
                <Legend />
                {SERIES.map(([key, label, color]) => (
                  <Bar key={key} dataKey={key} name={label()} stackId="events" fill={color} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel title={m.admin_overview_posture()}>
          <ul className="so-list so-posture">
            {data.posture.map((item) => (
              <li key={item.key}>
                <span>{POSTURE_LABELS[item.key]?.() ?? item.key}</span>
                {item.ok
                  ? <span className="so-posture__ok" aria-label={m.admin_posture_ok()}><CheckCircle2 aria-hidden /></span>
                  : <Badge tone="warning" icon={<CircleAlert aria-hidden />}>{m.admin_posture_todo()}</Badge>}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <Panel title={m.admin_overview_latest()} actions={<LinkButton to={ALERTS_URL} size="sm">{m.admin_overview_view_all()}</LinkButton>}>
        {data.latest_alerts.length ? (
          <ul className="so-list">
            {data.latest_alerts.map((alert) => (
              <li key={alert.id}>
                <TextLink to={`${ALERTS_URL}?alert=${alert.id}`}>{securityAlertRuleLabel(alert.rule)}</TextLink>
                <span className="so-kpi__hint">{alert.ip || ''} · {formatDateTime(alert.last_seen_at)}</span>
                <Badge tone={ALERT_SEVERITY_TONES[alert.severity]}>{securityAlertSeverityLabel(alert.severity)}</Badge>
              </li>
            ))}
          </ul>
        ) : <p className="so-kpi__hint">{m.admin_overview_no_alerts()}</p>}
      </Panel>
    </>
  )
}

/** Trang Tổng quan bảo mật (superuser). */
export default function SecurityOverview() {
  const query = useQuery({ queryKey: securityAlertKeys.overview, queryFn: ({ signal }) => getSecurityOverview({ signal }), refetchInterval: 60_000 })
  return (
    <Page>
      <PageHeader title={m.admin_overview_title()} description={m.admin_overview_subtitle()} />
      <QueryState query={query} errorTitle={m.admin_access_load_error()}>
        {(data) => <Overview data={data} />}
      </QueryState>
    </Page>
  )
}
