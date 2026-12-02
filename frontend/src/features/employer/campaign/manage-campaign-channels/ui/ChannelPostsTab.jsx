import { useMutation, useQuery } from '@tanstack/react-query'
import { Copy, PenLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, getSocialConnections, updateCampaignChannel } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message } from '@/shared/lib/toast'
import { Button, Checkbox, Input, SkeletonText } from '@/shared/ui/core'
import { copyText, postText, summary } from '../lib/channel-kinds'
import { useRefreshChannels } from '../model/use-campaign-channels'
import ChannelSocialPosts from './ChannelSocialPosts'

const TARGET_LABELS = {
  landing: () => m.employer_campaign_post_target_landing(),
  job: () => m.employer_campaign_post_target_job(),
  company: () => m.employer_campaign_post_target_company(),
}

// Bài đang dùng của kênh đăng tay: đọc lướt, sao chép, sửa và đánh dấu đã đăng.
function ManualPost({ campaign, channel, editable, text, onEdit }) {
  const refresh = useRefreshChannels(campaign.public_id)
  const [postedUrl, setPostedUrl] = useState(channel.posted_url || '')
  const update = useMutation({
    mutationFn: (payload) => updateCampaignChannel(campaign.public_id, channel.public_id, payload),
    onSuccess: refresh,
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_content_update_error())),
  })
  const jobs = channel.jobs.length ? m.employer_campaign_post_jobs_count({ count: channel.jobs.length }) : m.employer_campaign_post_jobs_newest()

  return (
    <article className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface px-3.5 py-3">
      <p className="line-clamp-3 text-[13px] text-fg">{summary(text)}</p>
      <p className="text-xs text-fg-muted">{jobs} · {TARGET_LABELS[channel.target]?.()}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" icon={<Copy aria-hidden />} onClick={() => copyText(text, m.employer_campaign_content_copy_label(), message)}>
          {m.employer_campaign_content_copy()}
        </Button>
        {editable && <Button size="sm" icon={<PenLine aria-hidden />} onClick={onEdit}>{m.employer_campaign_composer_edit()}</Button>}
        {editable && (
          <Checkbox checked={Boolean(channel.posted_at)} disabled={update.isPending} onChange={(posted) => update.mutate({ posted })}>
            {m.employer_campaign_content_posted()}
          </Checkbox>
        )}
      </div>
      {editable && channel.posted_at && (
        <Input
          size="sm"
          value={postedUrl}
          aria-label={m.employer_campaign_content_posted_url_placeholder()}
          placeholder={m.employer_campaign_content_posted_url_placeholder()}
          onChange={(event) => setPostedUrl(event.target.value)}
          onBlur={() => postedUrl !== (channel.posted_url || '') && update.mutate({ posted_url: postedUrl.trim() })}
        />
      )}
    </article>
  )
}

/**
 * Tab Bài đăng: một nút soạn bài và danh sách bài. Soạn bài là một màn khác trong cùng Sheet
 * (`onCompose`), tab chỉ hiện kết quả: bài tự đăng hoặc bài đang dùng để đăng tay.
 */
export default function ChannelPostsTab({ campaign, channel, network, editable, onCompose }) {
  const connectionsQuery = useQuery({ queryKey: campaignKeys.socialConnections, queryFn: getSocialConnections, enabled: Boolean(network) })
  // Kênh có mạng tự đăng nhưng chưa nối tài khoản vẫn đăng tay được.
  const connected = (connectionsQuery.data || []).some((item) => item.network === network?.key && item.status === 'connected')
  const text = postText(channel.rendered_content)
  if (network && connectionsQuery.isPending) return <SkeletonText lines={3} />

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-prose text-[13px] text-fg-muted">
          {connected ? m.employer_campaign_posts_intro({ network: network.label }) : m.employer_campaign_post_manual_note({ kind: channel.kind_label })}
        </p>
        {editable && <Button variant="primary" icon={<Plus aria-hidden />} className="shrink-0" onClick={onCompose}>{m.employer_campaign_composer_open()}</Button>}
      </div>
      {network && <ChannelSocialPosts campaign={campaign} channel={channel} network={network} editable={editable} hideWhenEmpty={!connected} />}
      {!connected && (text
        ? <ManualPost campaign={campaign} channel={channel} editable={editable} text={text} onEdit={onCompose} />
        : <p className="text-[13px] text-fg-muted">{m.employer_campaign_post_empty()}</p>)}
    </div>
  )
}
