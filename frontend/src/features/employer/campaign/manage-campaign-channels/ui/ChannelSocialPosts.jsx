import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CircleX, Clock, LoaderCircle, PauseCircle } from 'lucide-react'
import { useState } from 'react'
import { campaignKeys, cancelChannelPost, getChannelPosts, rescheduleChannelPost } from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import { Badge, Button, LinkButton, Pagination, SkeletonText } from '@/shared/ui/core'
import { summary } from '../lib/channel-kinds'

const STATUS = {
  scheduled: { icon: Clock, tone: 'info' },
  publishing: { icon: LoaderCircle, tone: 'info' },
  published: { icon: CircleCheck, tone: 'success' },
  postponed: { icon: PauseCircle, tone: 'warning' },
  failed: { icon: CircleX, tone: 'danger' },
  delete_failed: { icon: CircleX, tone: 'danger' },
  deleted: { icon: CircleCheck, tone: 'neutral' },
}
const PAGE_SIZE = 3
const OPEN = ['scheduled', 'postponed', 'failed']
// Bài còn trên mạng: đã đăng, hoặc chờ NTD tự gỡ khi mạng không gỡ được.
const OPEN_LINK = ['published', 'delete_failed']
// Bài đã tới giờ, đang chờ worker (`queued`) hiển thị như đang đăng.
const shownStatus = (post) => (post.queued ? 'publishing' : post.status)
// Đang đăng thì làm mới nhanh để thấy kết quả; còn bài hẹn giờ thì thưa hơn.
function refreshEvery(posts = []) {
  if (posts.some((post) => shownStatus(post) === 'publishing')) return 3_000
  return posts.some((post) => post.status === 'scheduled') ? 15_000 : false
}

function postTime(post) {
  if (post.status === 'published') return m.employer_campaign_posts_published_at({ time: formatDateTime(post.published_at) })
  if (post.status === 'deleted') return m.employer_campaign_posts_deleted_at({ time: formatDateTime(post.deleted_at) })
  return m.employer_campaign_posts_scheduled_for({ time: formatDateTime(post.scheduled_for) })
}

function PostCard({ post, network, editable, retry, cancel }) {
  const status = shownStatus(post)
  const meta = STATUS[status] || STATUS.scheduled
  const Icon = meta.icon
  const [cover, ...more] = post.images || []
  const canOpen = post.permalink && OPEN_LINK.includes(post.status)
  const canRetry = editable && ['postponed', 'failed'].includes(post.status)
  const canCancel = editable && OPEN.includes(post.status)
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-line bg-surface px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-fg-muted">
        <Badge tone={meta.tone} icon={<Icon aria-hidden className={status === 'publishing' ? 'motion-safe:animate-spin' : undefined} />}>{post.status_label}</Badge>
        <span>{postTime(post)}</span>
        {post.account_name && <span className="min-w-0 truncate">· {post.account_name}</span>}
      </div>
      <div className="flex items-start gap-3">
        {cover && (
          <span className="relative size-14 shrink-0 overflow-hidden rounded-lg border border-line bg-subtle">
            <img src={cover} alt={m.employer_campaign_posts_image_alt({ index: 1 })} className="size-full object-contain" />
            {more.length > 0 && <span aria-hidden className="absolute right-0.5 bottom-0.5 rounded bg-fg/70 px-1 text-[11px] text-surface">+{more.length}</span>}
          </span>
        )}
        <p className="line-clamp-2 flex-1 text-[13px] text-fg">{summary(post.message)}</p>
      </div>
      {post.error_message && <p className="rounded-lg bg-danger-soft px-2.5 py-1.5 text-xs text-danger">{post.error_message}</p>}
      {(canOpen || canRetry || canCancel) && (
        <div className="flex flex-wrap items-center gap-2">
          {canOpen && <LinkButton size="sm" variant="link" href={post.permalink}>{m.employer_campaign_posts_open_on_facebook({ network: network.platform })}</LinkButton>}
          {canRetry && (
            <Button size="sm" loading={retry.isPending && retry.variables === post.public_id} onClick={() => retry.mutate(post.public_id)}>
              {m.employer_campaign_posts_repost()}
            </Button>
          )}
          {canCancel && <Button size="sm" variant="ghost" danger onClick={() => cancel.mutate(post.public_id)}>{m.employer_campaign_posts_cancel()}</Button>}
        </div>
      )}
    </li>
  )
}

/**
 * Bài tự đăng của kênh: mới nhất trước, lỗi kèm cách xử lý, đăng lại hoặc hủy.
 * `hideWhenEmpty`: kênh chưa nối tài khoản chỉ hiện lịch sử khi đã có bài.
 */
export default function ChannelSocialPosts({ campaign, channel, network, editable, hideWhenEmpty = false }) {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const key = campaignKeys.channelPosts(campaign.public_id, channel.public_id)
  const postsQuery = useQuery({
    queryKey: key,
    queryFn: () => getChannelPosts(campaign.public_id, channel.public_id),
    refetchInterval: (query) => refreshEvery(query.state.data),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  const onError = (error) => message.error(getApiErrorMessage(error, m.employer_campaign_posts_update_error()))
  const cancel = useMutation({ mutationFn: (postId) => cancelChannelPost(campaign.public_id, channel.public_id, postId), onSuccess: refresh, onError })
  const retry = useMutation({
    mutationFn: (postId) => rescheduleChannelPost(campaign.public_id, channel.public_id, postId, new Date().toISOString()),
    onSuccess: () => {
      message.success(m.employer_campaign_posts_retried())
      refresh()
    },
    onError,
  })
  const posts = (postsQuery.data || []).filter((post) => post.status !== 'cancelled')
  if (postsQuery.isPending) return <SkeletonText lines={2} />
  if (hideWhenEmpty && !posts.length) return null
  if (!posts.length) return <p className="text-[13px] text-fg-muted">{m.employer_campaign_posts_empty({ network: network.label })}</p>
  // Bài bị hủy/xóa làm danh sách ngắn lại thì lùi về trang cuối còn bài.
  const current = Math.min(page, Math.ceil(posts.length / PAGE_SIZE))

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-2.5" aria-label={m.employer_campaign_posts_timeline_aria({ network: network.label })}>
        {posts.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((post) => (
          <PostCard key={post.public_id} post={post} network={network} editable={editable} retry={retry} cancel={cancel} />
        ))}
      </ol>
      {posts.length > PAGE_SIZE && <Pagination page={current} pageSize={PAGE_SIZE} total={posts.length} onChange={setPage} />}
    </div>
  )
}
