import { ArrowLeft, Ellipsis, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ChannelIcon, networkForKind, useSocialNetworks } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatMoney, formatNumber } from '@/shared/lib/format'
import { message } from '@/shared/lib/toast'
import HelpTip from '@/shared/ui/HelpTip'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { IconButton, Menu, Sheet, SheetTitle, Tabs } from '@/shared/ui/core'
import { percentOf } from '../lib/channel-kinds'
import { CHANNEL_METRIC_HELP as HELP } from '../lib/metric-help'
import { useChannelMutations } from '../model/use-campaign-channels'
import ChannelCostsTab from './ChannelCostsTab'
import ChannelLinksTab from './ChannelLinksTab'
import ChannelPostsTab from './ChannelPostsTab'
import PostComposer from './PostComposer'

function Kpis({ channel }) {
  const items = [
    {
      key: 'clicks',
      label: <>{m.employer_campaign_channel_clickers()}<HelpTip label={m.employer_campaign_channel_clickers_help_label()}>{HELP.clicks}</HelpTip></>,
      value: formatNumber(channel.unique_clicks),
    },
    {
      key: 'applications',
      label: (
        <>
          {m.employer_campaign_channel_applications()}
          <HelpTip label={m.employer_campaign_channel_applications_help_label()}>
            {m.employer_campaign_channel_applications_help({ applications: HELP.applications, rate: HELP.applyRate })}
          </HelpTip>
        </>
      ),
      value: formatNumber(channel.applications),
      hint: m.employer_campaign_channel_rate_of_clickers({ rate: percentOf(channel.applications, channel.unique_clicks) }),
    },
    {
      key: 'hires',
      label: <>{m.employer_campaign_funnel_accepted()}<HelpTip label={m.employer_campaign_channel_hires_help_label()}>{HELP.hires}</HelpTip></>,
      value: formatNumber(channel.hires),
    },
    {
      key: 'spent',
      label: <>{m.employer_campaign_channel_spent()}<HelpTip label={m.employer_campaign_channel_spent_help_label()}>{HELP.spent}</HelpTip></>,
      value: formatMoney(channel.cost),
    },
  ]
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line sm:grid-cols-4">
      {items.map((item, index) => (
        <div key={item.key} className={`border-line px-3.5 py-2.5 ${index % 2 ? 'border-l' : ''} ${index > 1 ? 'border-t sm:border-t-0' : ''} ${index === 2 ? 'sm:border-l' : ''}`}>
          <dt className="text-xs text-fg-muted">{item.label}</dt>
          <dd className="mt-0.5 text-lg font-semibold text-fg tabular-nums">{item.value}</dd>
          {item.hint && <span className="text-[11px] text-fg-subtle">{item.hint}</span>}
        </div>
      ))}
    </dl>
  )
}

/**
 * Chi tiết một kênh trong Sheet: số liệu, ba tab (Bài đăng / Link & QR / Chi phí). Soạn bài là
 * một màn trong cùng Sheet (nút quay lại ở đầu), không mở thêm ngăn chồng.
 */
export default function ChannelSheet({ campaign, channel, editable, onClose }) {
  const [tab, setTab] = useState('post')
  const [composing, setComposing] = useState(false)
  const networksQuery = useSocialNetworks()
  const network = channel ? networkForKind(networksQuery.data, channel.kind) : null
  const { remove } = useChannelMutations(campaign.public_id)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const close = () => {
    setComposing(false)
    setTab('post')
    onClose()
  }
  const confirmDelete = () => requestConfirmation({
    title: m.employer_campaign_channel_delete_confirm({ label: channel.label }),
    description: m.employer_campaign_channel_delete_confirm_content(),
    confirmText: m.employer_campaign_channel_delete(),
    cancelText: m.employer_campaign_channel_keep(),
    danger: true,
    onConfirm: () => remove.mutateAsync(channel.public_id).then(() => {
      message.success(m.employer_campaign_channel_deleted({ label: channel.label }))
      close()
    }),
    onConfirmError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_channel_delete_error())),
  })

  const header = !channel ? null : composing ? (
    <div className="flex min-w-0 items-center gap-2">
      <IconButton size="sm" label={m.employer_campaign_composer_back()} onClick={() => setComposing(false)}><ArrowLeft aria-hidden /></IconButton>
      <SheetTitle className="ds-dialog__title truncate">{m.employer_campaign_composer_title({ label: channel.label })}</SheetTitle>
    </div>
  ) : (
    <div className="flex min-w-0 items-center gap-3">
      <ChannelIcon kind={channel.kind} size="md" />
      <div className="min-w-0">
        <SheetTitle className="ds-dialog__title truncate">{channel.label}</SheetTitle>
        <p className="text-[13px] text-fg-muted">
          {channel.kind_label}{channel.posted_at ? m.employer_campaign_channel_posted_suffix() : m.employer_campaign_channel_not_posted_suffix()}
        </p>
      </div>
    </div>
  )

  return (
    <Sheet open={Boolean(channel)} onClose={close} size="lg" header={header} actions={editable && channel && !composing && (
      <Menu
        trigger={<IconButton size="sm" label={m.employer_campaign_channel_actions_aria({ label: channel.label })}><Ellipsis aria-hidden /></IconButton>}
        items={[{ key: 'delete', label: m.employer_campaign_channel_delete(), icon: <Trash2 aria-hidden />, danger: true, onSelect: confirmDelete }]}
      />
    )}
    >
      {channel && (composing ? (
        <PostComposer campaign={campaign} channel={channel} network={network} onBack={() => setComposing(false)} onDone={() => setComposing(false)} />
      ) : (
        <div className="flex flex-col gap-4">
          <Kpis channel={channel} />
          <Tabs
            value={tab}
            onChange={setTab}
            panelClassName="pt-4"
            items={[
              {
                value: 'post',
                label: m.employer_campaign_channel_tab_content(),
                content: <ChannelPostsTab campaign={campaign} channel={channel} network={network} editable={editable} onCompose={() => setComposing(true)} />,
              },
              { value: 'link', label: m.employer_campaign_channel_tab_link(), content: <ChannelLinksTab channel={channel} /> },
              { value: 'costs', label: m.employer_campaign_channel_tab_costs(), content: <ChannelCostsTab campaign={campaign} channel={channel} editable={editable} /> },
            ]}
          />
        </div>
      ))}
      {confirmationModal}
    </Sheet>
  )
}
