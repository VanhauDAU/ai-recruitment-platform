import { useQuery } from '@tanstack/react-query'
import { Clock, Eye, Inbox, TrendingUp } from 'lucide-react'
import { campaignKeys, getCampaignHealth } from '@/entities/campaign/campaign'
import { CampaignReportExport } from '@/features/employer/campaign/export-campaign-report'
import { m } from '@/shared/config/i18n'
import { formatDate, formatMoney, formatNumber } from '@/shared/lib/format'
import HelpTip from '@/shared/ui/HelpTip'
import { Alert, Badge, Progress, QueryState, SkeletonText, TextLink } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import HealthTrendChart from './HealthTrendChart'
import MetricTiles from './MetricTiles'

// Progress tone brand đang ra màu --ds-progress (tím): đặt lại biến cho thanh màu thương hiệu.
const BRAND_PROGRESS = { '--ds-progress': 'var(--ds-brand)' }
const num = (value, digits = 1) => formatNumber(value, { maximumFractionDigits: digits })

const STATUS = {
  achieved: { label: () => m.employer_campaign_health_status_achieved(), tone: 'success' },
  on_track: { label: () => m.employer_campaign_health_status_on_track(), tone: 'success' },
  at_risk: { label: () => m.employer_campaign_health_status_at_risk(), tone: 'warning' },
  off_track: { label: () => m.employer_campaign_health_status_off_track(), tone: 'danger' },
  insufficient_data: { label: () => m.employer_campaign_health_status_insufficient_data(), tone: 'neutral' },
  no_target: { label: () => m.employer_campaign_health_status_no_target(), tone: 'neutral' },
}

const FUNNEL = [
  ['applied', () => m.employer_campaign_funnel_applied()],
  ['viewed', () => m.employer_campaign_funnel_viewed()],
  ['shortlisted', () => m.employer_campaign_funnel_shortlisted()],
  ['interviewed', () => m.employer_campaign_funnel_interviewed()],
  ['accepted', () => m.employer_campaign_funnel_accepted()],
]

function summary(health, campaign) {
  const deadline = campaign.is_continuous || !campaign.target_date
    ? m.employer_campaign_health_deadline_next_30_days()
    : m.employer_campaign_health_deadline_before({ date: formatDate(campaign.target_date) })
  if (health.status === 'no_target') return m.employer_campaign_health_summary_no_target()
  if (health.status === 'insufficient_data') return m.employer_campaign_health_summary_insufficient()
  if (health.status === 'achieved') return m.employer_campaign_health_summary_achieved({ accepted: health.accepted, headcount: health.headcount })
  return m.employer_campaign_health_summary_forecast({ forecast: num(health.forecast), headcount: health.headcount, deadline })
}

function alertItems(health) {
  const items = {
    forecast_at_risk: {
      title: m.employer_campaign_health_alert_forecast_title(),
      text: health.required_velocity == null
        ? m.employer_campaign_health_alert_forecast_slow()
        : m.employer_campaign_health_alert_forecast_text({ required: num(health.required_velocity, 2), current: num(health.velocity_7d, 2) }),
      action: [m.employer_campaign_health_action_add_channel(), '?active_tab=channels'],
    },
    backlog: {
      title: m.employer_campaign_health_alert_backlog_title({ count: health.response.backlog }),
      text: m.employer_campaign_health_alert_backlog_text(),
      action: [m.employer_campaign_health_action_view_cv(), '?active_tab=apply_cv'],
    },
    channel_zero_apply: {
      title: m.employer_campaign_health_alert_silent_title(),
      text: health.silent_channels
        .map((channel) => m.employer_campaign_health_alert_silent_item({ label: channel.label, clicks: channel.clicks }))
        .join(', '),
      action: [m.employer_campaign_health_action_view_channels(), '?active_tab=channels'],
    },
    budget_overburn: {
      title: m.employer_campaign_health_alert_budget_title(),
      text: m.employer_campaign_health_alert_budget_text({ used: num(health.budget.used_percent), ratio: num(health.budget.burn_ratio, 2) }),
      action: [m.employer_campaign_health_action_view_costs(), '?active_tab=channels'],
    },
  }
  return health.alerts.map((key) => ({ key, ...items[key] })).filter((item) => item.title)
}

function StatusBanner({ campaign, health }) {
  const status = STATUS[health.status] || STATUS.insufficient_data
  const judged = ['on_track', 'at_risk', 'off_track'].includes(health.status)
  return (
    <Panel>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-fg-muted">{m.employer_campaign_health_eyebrow()}</p>
          <h2 className="mt-1 flex items-center gap-1 text-xl font-semibold text-fg">
            <Badge tone={status.tone} size="lg">{status.label()}</Badge>
            <HelpTip label={m.employer_campaign_health_status_help_label()}>{m.employer_campaign_health_status_help()}</HelpTip>
          </h2>
          <p className="mt-2 max-w-prose text-sm text-fg">{summary(health, campaign)}</p>
          {judged && health.required_velocity != null && (
            <p className="mt-1 max-w-prose text-sm text-fg-muted">
              {m.employer_campaign_health_pace_prefix()}
              <strong className="font-semibold text-fg">{m.employer_campaign_health_per_day({ value: num(health.required_velocity, 2) })}</strong>
              {m.employer_campaign_health_pace_suffix({ value: num(health.velocity_7d, 2) })}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-3 sm:items-end">
          <div className="flex flex-col sm:items-end">
            <span className="text-xs text-fg-muted">
              {m.employer_campaign_funnel_accepted()}
              <HelpTip label={m.employer_campaign_health_hired_help_label()}>{m.employer_campaign_health_hired_help()}</HelpTip>
            </span>
            <strong className="text-3xl font-semibold text-fg tabular-nums">
              {health.accepted}<small className="text-base font-medium text-fg-subtle">/{health.headcount || '—'}</small>
            </strong>
          </div>
          <CampaignReportExport campaign={campaign} />
        </div>
      </div>
    </Panel>
  )
}

function Funnel({ health }) {
  const rows = Object.fromEntries(health.funnel.map((row) => [row.stage, row]))
  return (
    <Panel
      title={<>{m.employer_campaign_health_funnel_title()}<HelpTip label={m.employer_campaign_health_funnel_help_label()}>{m.employer_campaign_health_funnel_help()}</HelpTip></>}
      description={m.employer_campaign_health_funnel_description()}
    >
      <ol className="flex flex-col gap-2.5" style={BRAND_PROGRESS}>
        {FUNNEL.map(([key, label]) => {
          const row = rows[key] || { count: 0, percent_of_applications: null }
          return (
            <li key={key} className="grid grid-cols-[88px_minmax(0,1fr)_72px] items-center gap-2.5 text-[13px]">
              <span className="text-fg-muted">{label()}</span>
              <Progress value={row.percent_of_applications || 0} label={label()} />
              <span className="text-right font-semibold text-fg tabular-nums">
                {row.count}
                {row.percent_of_applications != null && key !== 'applied' && <small className="ml-1 font-normal text-fg-subtle">{num(row.percent_of_applications)}%</small>}
              </span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function Budget({ budget }) {
  return (
    <Panel
      title={<>{m.employer_campaign_health_budget_title()}<HelpTip label={m.employer_campaign_health_budget_help_label()}>{m.employer_campaign_health_budget_help()}</HelpTip></>}
      description={m.employer_campaign_health_budget_description()}
    >
      {budget.budget_max ? (
        <div className="flex flex-col gap-2" style={BRAND_PROGRESS}>
          <p className="text-sm text-fg-muted"><strong className="text-xl font-semibold text-fg">{formatMoney(budget.spent)}</strong> / {formatMoney(budget.budget_max)}</p>
          <Progress value={budget.used_percent || 0} tone={budget.burn_ratio > 1.2 ? 'danger' : 'brand'} label={m.employer_campaign_health_budget_title()} />
          <p className="text-[13px] text-fg-muted">
            {m.employer_campaign_health_budget_used({ used: num(budget.used_percent) })}
            {budget.burn_ratio != null && m.employer_campaign_health_budget_burn({ ratio: num(budget.burn_ratio, 2) })}.
          </p>
        </div>
      ) : <p className="text-[13px] text-fg-muted">{m.employer_campaign_health_budget_empty({ spent: formatMoney(budget.spent) })}</p>}
    </Panel>
  )
}

function Formula({ health, campaign }) {
  return (
    <Panel>
      <details className="text-[13px] text-fg-muted">
        <summary className="cursor-pointer text-sm font-semibold text-fg">{m.employer_campaign_health_formula_summary()}</summary>
        <p className="mt-2">{m.employer_campaign_health_formula_text()}</p>
        <ul className="mt-2 list-disc pl-5 leading-6">
          <li>{m.employer_campaign_health_formula_pipeline({ fresh: health.pipeline.new, shortlisted: health.pipeline.shortlisted, interviewed: health.pipeline.interviewed })}</li>
          <li>
            {m.employer_campaign_health_formula_rates({
              fresh: num(health.stage_rates.new * 100),
              shortlisted: num(health.stage_rates.shortlisted * 100),
              interviewed: num(health.stage_rates.interviewed * 100),
            })}
            {Object.values(health.stage_rate_sources).includes('default') && m.employer_campaign_health_formula_rates_default()}.
          </li>
          <li>{m.employer_campaign_health_formula_hire_rate({ rate: num(health.hire_rate * 100) })}</li>
          <li>
            {m.employer_campaign_health_formula_days_left({ count: health.days_left })}
            {campaign.is_continuous ? m.employer_campaign_health_formula_continuous() : ''}
            {m.employer_campaign_health_formula_thresholds()}
          </li>
        </ul>
      </details>
    </Panel>
  )
}

/** Tab Sức khỏe: trạng thái so với chỉ tiêu, cảnh báo cần xử lý, tốc độ phản hồi, phễu, ngân sách, xu hướng. */
export default function CampaignHealthPanel({ campaign }) {
  const query = useQuery({ queryKey: campaignKeys.health(campaign.public_id), queryFn: () => getCampaignHealth(campaign.public_id) })
  return (
    <QueryState query={query} skeleton={<SkeletonText lines={8} />} errorTitle={m.employer_campaign_health_load_error()}>
      {({ health, history }) => {
        const alerts = alertItems(health)
        const { response } = health
        return (
          <div className="flex flex-col gap-4">
            <StatusBanner campaign={campaign} health={health} />
            {alerts.length > 0 && (
              <Alert tone="warning" title={m.employer_campaign_health_alerts_title({ count: alerts.length })}>
                <ul className="mt-1 flex flex-col gap-2">
                  {alerts.map((alert) => (
                    <li key={alert.key} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                      <span className="min-w-0">
                        <strong className="font-semibold">{alert.title}</strong>
                        {alert.text && <span className="block break-words">{alert.text}</span>}
                      </span>
                      <TextLink to={alert.action[1]} className="shrink-0">{alert.action[0]}</TextLink>
                    </li>
                  ))}
                </ul>
              </Alert>
            )}
            <MetricTiles
              items={[
                {
                  key: 'velocity',
                  icon: <TrendingUp aria-hidden />,
                  label: m.employer_campaign_health_velocity_label(),
                  value: num(health.velocity_7d, 2),
                  hint: m.employer_campaign_health_velocity_hint({ value: num(health.velocity_all, 2) }),
                  help: m.employer_campaign_health_velocity_help(),
                },
                {
                  key: 'time-to-view',
                  icon: <Clock aria-hidden />,
                  label: m.employer_campaign_health_time_to_view_label(),
                  value: response.median_hours_to_view == null ? '—' : m.employer_campaign_health_hours({ hours: num(response.median_hours_to_view) }),
                  hint: m.employer_campaign_health_time_to_view_hint(),
                  help: m.employer_campaign_health_time_to_view_help(),
                },
                {
                  key: 'viewed-48h',
                  icon: <Eye aria-hidden />,
                  label: m.employer_campaign_health_viewed_48h_label(),
                  value: response.viewed_within_48h_percent == null ? '—' : `${num(response.viewed_within_48h_percent)}%`,
                  hint: m.employer_campaign_health_viewed_48h_hint(),
                  help: m.employer_campaign_health_viewed_48h_help(),
                },
                {
                  key: 'backlog',
                  icon: <Inbox aria-hidden />,
                  label: m.employer_campaign_health_backlog_label(),
                  value: num(response.backlog, 0),
                  hint: m.employer_campaign_health_backlog_hint(),
                  help: m.employer_campaign_health_backlog_help(),
                },
              ]}
            />
            <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
              <Funnel health={health} />
              <Budget budget={health.budget} />
            </div>
            <Panel title={m.employer_campaign_health_trend_title()} description={m.employer_campaign_health_trend_description()}>
              <HealthTrendChart history={history} headcount={health.headcount} />
            </Panel>
            <Formula health={health} campaign={campaign} />
          </div>
        )
      }}
    </QueryState>
  )
}
