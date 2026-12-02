import { useState } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Checkbox, QueryState, SkeletonText } from '@/shared/ui/core'
import { suggestChannelLabel, takenChannelLabels } from '../lib/channel-kinds'
import { useCampaignChannels, useChannelMutations } from '../model/use-campaign-channels'
import { useChannelKinds } from '../model/use-channel-kinds'
import { KindHint, KindTitle } from './KindLabel'

const CARD = 'rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong has-[[data-checked]]:border-brand has-[[data-checked]]:bg-brand-soft'
const GRID = 'grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(min(210px,100%),1fr))]'
// Kênh đã có kết quả (người bấm, hồ sơ, chi phí, đã đăng) thì hỏi lại trước khi bỏ.
const hasResults = (channel) => Boolean(channel.unique_clicks || channel.applications || Number(channel.cost) || channel.posted_at)

function KindList({ title, description, items, channels, pending, onToggle }) {
  return (
    <section className="flex flex-col gap-2">
      <header>
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        <p className="text-xs text-fg-muted">{description}</p>
      </header>
      <div className={GRID}>
        {items.map((item) => {
          const ofKind = channels.filter((channel) => channel.kind === item.kind)
          return (
            <Checkbox
              key={item.kind}
              className={CARD}
              checked={ofKind.length > 0}
              disabled={pending === item.kind}
              onChange={(checked) => onToggle(item.kind, checked, ofKind)}
              description={ofKind.length ? ofKind.map((channel) => channel.label).join(', ') : <KindHint item={item} />}
            >
              <KindTitle kind={item.kind} label={item.label} />
            </Checkbox>
          )
        })}
      </div>
    </section>
  )
}

/**
 * Bước "Kênh phân phối" của wizard: tích loại kênh sẽ đăng (mỗi loại tạo một kênh có link theo
 * dõi), bỏ tích để xóa. Soạn bài, link/QR và chi phí làm ở tab Kênh của chiến dịch.
 */
export default function CampaignChannelPicker({ campaign }) {
  const channelsQuery = useCampaignChannels(campaign.public_id)
  const kinds = useChannelKinds()
  const { create, remove } = useChannelMutations(campaign.public_id)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const channels = channelsQuery.data || []
  const [pending, setPending] = useState(null)
  const onError = (fallback) => (error) => message.error(getApiErrorMessage(error, fallback))
  // Khóa ô đang xử lý tới khi xong, tránh bấm hai lần tạo hai kênh.
  const busy = (kind, work) => {
    setPending(kind)
    return work().finally(() => setPending(null))
  }
  const removeAll = (kind, ofKind) => busy(kind, () => Promise.all(ofKind.map((channel) => remove.mutateAsync(channel.public_id))))

  function toggle(kind, checked, ofKind) {
    if (checked) {
      const label = suggestChannelLabel(kind, takenChannelLabels(channels))
      busy(kind, () => create.mutateAsync({ kind, label })).catch(onError(m.employer_campaign_add_channel_error()))
      return
    }
    if (!ofKind.some(hasResults)) {
      removeAll(kind, ofKind).catch(onError(m.employer_campaign_channel_delete_error()))
      return
    }
    const labels = ofKind.map((channel) => channel.label).join(', ')
    requestConfirmation({
      title: m.employer_campaign_channel_delete_confirm({ label: labels }),
      description: m.employer_campaign_channel_delete_confirm_content(),
      confirmText: m.employer_campaign_channel_delete(),
      cancelText: m.employer_campaign_channel_keep(),
      danger: true,
      onConfirm: () => removeAll(kind, ofKind),
      onConfirmError: onError(m.employer_campaign_channel_delete_error()),
    })
  }

  return (
    <QueryState query={channelsQuery} skeleton={<SkeletonText lines={6} />} errorTitle={m.employer_campaign_board_load_error()} isEmpty={() => false}>
      {kinds.loading ? <SkeletonText lines={6} /> : (
        <div className="flex flex-col gap-5">
          {kinds.auto.length > 0 && (
            <KindList
              title={m.employer_campaign_add_channel_auto_title()}
              description={m.employer_campaign_add_channel_auto_desc()}
              items={kinds.auto}
              channels={channels}
              pending={pending}
              onToggle={toggle}
            />
          )}
          <KindList
            title={m.employer_campaign_add_channel_manual_title()}
            description={m.employer_campaign_add_channel_manual_desc()}
            items={kinds.manual}
            channels={channels}
            pending={pending}
            onToggle={toggle}
          />
          {confirmationModal}
        </div>
      )}
    </QueryState>
  )
}
