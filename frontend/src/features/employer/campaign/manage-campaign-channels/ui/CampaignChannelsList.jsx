import { Plus, Share2 } from 'lucide-react'
import { useState } from 'react'
import { ChannelIcon } from '@/entities/campaign/campaign'
import { m } from '@/shared/config/i18n'
import { formatMoney, formatNumber } from '@/shared/lib/format'
import { Badge, Button, EmptyState, QueryState } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import { useCampaignChannels } from '../model/use-campaign-channels'
import AddChannelDialog from './AddChannelDialog'
import ChannelSheet from './ChannelSheet'

const COLUMNS = [
  {
    key: 'channel',
    title: m.employer_campaign_channels_col_channel(),
    card: 'title',
    minWidth: 220,
    render: (channel) => (
      <span className="flex min-w-0 items-center gap-3">
        <ChannelIcon kind={channel.kind} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-fg">{channel.label}</span>
          <span className="block text-[12.5px] text-fg-subtle">{channel.kind_label}</span>
        </span>
      </span>
    ),
  },
  { key: 'clicks', title: m.employer_campaign_report_clickers(), align: 'right', render: (channel) => formatNumber(channel.unique_clicks) },
  { key: 'applications', title: m.employer_campaign_report_applications(), align: 'right', render: (channel) => formatNumber(channel.applications) },
  { key: 'hires', title: m.employer_campaign_funnel_accepted(), align: 'right', render: (channel) => formatNumber(channel.hires) },
  { key: 'cost', title: m.employer_campaign_channel_spent(), align: 'right', render: (channel) => formatMoney(channel.cost) },
  {
    key: 'posted',
    title: m.employer_campaign_list_col_status(),
    render: (channel) => (channel.posted_at
      ? <Badge tone="success">{m.employer_campaign_channels_posted()}</Badge>
      : <Badge>{m.employer_campaign_channels_not_posted()}</Badge>),
  },
]

/**
 * Tab Kênh: mỗi kênh một dòng (biểu tượng, tên, số liệu chính, trạng thái); bấm dòng mở Sheet
 * chi tiết kênh. Chiến dịch đã kết thúc thì chỉ xem.
 */
export default function CampaignChannelsList({ campaign }) {
  const [adding, setAdding] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const channelsQuery = useCampaignChannels(campaign.public_id)
  const editable = !['completed', 'cancelled'].includes(campaign.status)
  const selected = (channelsQuery.data || []).find((channel) => channel.public_id === selectedId) || null
  const addButton = editable && (
    <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>{m.employer_campaign_health_action_add_channel()}</Button>
  )

  return (
    <Panel flush title={m.employer_campaign_step_channels()} description={m.employer_campaign_board_note()} actions={addButton}>
      <QueryState
        query={channelsQuery}
        errorTitle={m.employer_campaign_board_load_error()}
        empty={(
          <EmptyState
            icon={<Share2 />}
            title={m.employer_campaign_board_empty_title()}
            description={m.employer_campaign_board_empty()}
            action={editable && <Button onClick={() => setAdding(true)}>{m.employer_campaign_board_add_first()}</Button>}
          />
        )}
      >
        {(channels) => (
          <DataTable
            columns={COLUMNS}
            rows={channels}
            caption={m.employer_campaign_board_list_aria()}
            activeKey={selectedId}
            onRowClick={(channel) => setSelectedId(channel.public_id)}
          />
        )}
      </QueryState>
      <ChannelSheet campaign={campaign} channel={selected} editable={editable} onClose={() => setSelectedId(null)} />
      {editable && (
        <AddChannelDialog campaign={campaign} open={adding} onClose={() => setAdding(false)} onCreated={(channel) => setSelectedId(channel.public_id)} />
      )}
    </Panel>
  )
}
