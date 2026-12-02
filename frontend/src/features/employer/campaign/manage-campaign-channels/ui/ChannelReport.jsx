import { useQuery } from '@tanstack/react-query'
import { campaignKeys, getCampaignChannelReport } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { formatMoney, formatNumber } from '@/shared/lib/format'
import HelpTip from '@/shared/ui/HelpTip'
import { QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import { formatPercent } from '../lib/channel-kinds'
import { CHANNEL_METRIC_HELP as HELP } from '../lib/metric-help'

const TOTAL_KEY = 'total'
const money = (value) => (value == null ? '—' : formatMoney(value))
const withHelp = (title, label, help) => <>{title}<HelpTip label={label}>{help}</HelpTip></>

const COLUMNS = [
  {
    key: 'source',
    title: m.employer_campaign_report_source(),
    card: 'title',
    minWidth: 200,
    render: (row) => (row.key === TOTAL_KEY ? m.employer_campaign_report_total() : (
      <span className="flex flex-col">
        <span className="font-medium text-fg">{row.label}</span>
        {row.kind === 'organic' && (
          <span className="text-[11px] text-fg-subtle">
            {m.employer_campaign_report_no_link()}
            <HelpTip label={m.employer_campaign_report_organic_help_label()}>{m.employer_campaign_report_organic_help()}</HelpTip>
          </span>
        )}
      </span>
    )),
  },
  {
    key: 'clicks',
    title: withHelp(m.employer_campaign_report_clickers(), m.employer_campaign_report_clickers_help_label(), HELP.clicks),
    align: 'right',
    render: (row) => formatNumber(row.unique_clicks, { fallback: row.key === TOTAL_KEY ? '' : '—' }),
  },
  {
    key: 'applications',
    title: withHelp(m.employer_campaign_report_applications(), m.employer_campaign_report_applications_help_label(), HELP.applications),
    align: 'right',
    render: (row) => formatNumber(row.applications),
  },
  {
    key: 'rate',
    title: withHelp(m.employer_campaign_report_apply_rate(), m.employer_campaign_report_apply_rate_help_label(), HELP.applyRate),
    align: 'right',
    render: (row) => (row.key === TOTAL_KEY ? '' : formatPercent(row.apply_rate)),
  },
  {
    key: 'hires',
    title: withHelp(m.employer_campaign_funnel_accepted(), m.employer_campaign_channel_hires_help_label(), HELP.hires),
    align: 'right',
    render: (row) => formatNumber(row.hires),
  },
  {
    key: 'cost',
    title: withHelp(m.employer_campaign_channel_spent(), m.employer_campaign_channel_spent_help_label(), HELP.spent),
    align: 'right',
    render: (row) => {
      if (row.kind === 'organic') return '—'
      const share = row.budget_used_percent != null && m.employer_campaign_report_budget_share({ percent: formatPercent(row.budget_used_percent) })
      return <>{money(row.cost)}{share}</>
    },
  },
  {
    key: 'per-application',
    title: withHelp(m.employer_campaign_report_cost_per_application(), m.employer_campaign_report_cost_per_application_help_label(), HELP.costPerApplication),
    align: 'right',
    render: (row) => money(row.cost_per_application),
  },
  {
    key: 'per-hire',
    title: withHelp(m.employer_campaign_report_cost_per_hire(), m.employer_campaign_report_cost_per_hire_help_label(), HELP.costPerHire),
    align: 'right',
    render: (row) => money(row.cost_per_hire),
  },
]

/** So sánh hiệu quả từng kênh và các nguồn tự nhiên trên ProCV; dòng cuối là tổng. */
export default function ChannelReport({ campaignId }) {
  const reportQuery = useQuery({
    queryKey: campaignKeys.channelReport(campaignId),
    queryFn: () => getCampaignChannelReport(campaignId),
  })

  return (
    <Panel flush title={m.employer_campaign_channels_report_title()} description={m.employer_campaign_channels_report_intro()}>
      <QueryState query={reportQuery} errorTitle={m.employer_campaign_report_load_error()} isEmpty={(data) => !data?.rows?.length}>
        {({ rows, totals }) => (
          <DataTable
            columns={COLUMNS}
            rows={[...rows, { ...totals, key: TOTAL_KEY }]}
            rowKey="key"
            caption={m.employer_campaign_channels_report_title()}
            rowProps={(row) => (row.key === TOTAL_KEY ? { className: 'font-semibold' } : row.kind === 'organic' ? { className: 'bg-subtle' } : {})}
          />
        )}
      </QueryState>
    </Panel>
  )
}
