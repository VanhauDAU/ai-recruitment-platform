import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { memo, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  connectPath,
  conversationKeys,
  getConversations,
  LabelChips,
  messagePreview,
  prefetchConversation,
  useConversationLabels,
  useSyncConversationsPresence,
} from '@/entities/messaging/conversation'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { useIntersection } from '@/shared/hooks/use-intersection'
import { Avatar, Button, SearchInput, SkeletonText, Tabs } from '@/shared/ui/core'
import { formatConversationTime } from '../lib/conversation-time'
import ConversationMenu from './ConversationMenu'
import LabelFilter from './LabelFilter'

const FALLBACK_POLL_MS = 60_000
const PREFETCH_DELAY_MS = 65

const ConversationRow = memo(function ConversationRow({ portal, conversation, active, onWarm }) {
  const { counterpart = {}, job = {}, unread_count: unread } = conversation
  const name = counterpart.name || m.connect_counterpart_fallback()
  const hoverTimerRef = useRef(0)

  const handleEnter = () => {
    if (active) return
    window.clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = window.setTimeout(() => onWarm(conversation.public_id), PREFETCH_DELAY_MS)
  }
  const handleLeave = () => window.clearTimeout(hoverTimerRef.current)

  return (
    <li className="pc-conv-item" onMouseEnter={handleEnter} onMouseLeave={handleLeave}>
      <Link
        to={connectPath(portal, conversation.public_id)}
        onFocus={() => !active && onWarm(conversation.public_id)}
        aria-current={active ? 'page' : undefined}
        className={`pc-conv${active ? ' pc-conv--active' : ''}${unread ? ' pc-conv--unread' : ''}`}
      >
        <span className="pc-avatar-presence">
          <Avatar src={counterpart.avatar_url} name={name} size={40} fallback={portal === 'employer' ? 'mascot' : 'initials'} />
          {counterpart.online && <span className="pc-presence-dot" aria-label={m.connect_presence_online()} />}
        </span>
        <span className="pc-conv__body">
          <span className="pc-conv__line">
            <span className="pc-conv__name">{name}</span>
            <time className="pc-conv__time">{formatConversationTime(conversation.last_message_at || conversation.created_at)}</time>
          </span>
          <span className="pc-conv__line">
            <span className="pc-conv__job">{job.title}</span>
            <LabelChips labels={conversation.labels} max={1} className="pc-conv__labels" />
          </span>
          <span className="pc-conv__line">
            <span className="pc-conv__preview">
              {conversation.last_message ? messagePreview(conversation.last_message, { myRole: conversation.my_role }) : m.connect_list_no_message()}
            </span>
            {unread > 0 && <span className="pc-conv__dot" role="img" aria-label={m.connect_list_unread({ count: unread })} />}
          </span>
        </span>
      </Link>
      <ConversationMenu portal={portal} conversation={conversation} active={active} />
    </li>
  )
})

export default function ConversationList({ portal, activeId, emptyHint, extra }) {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const unread = filter === 'unread'
  const [labelFilter, setLabelFilter] = useState('')
  const { data: labels } = useConversationLabels(portal)
  const label = labels?.some((item) => item.public_id === labelFilter) ? labelFilter : ''
  const q = useDebouncedValue(search.trim(), 350)
  const live = useRealtimeOpen()
  const scrollRef = useRef(null)
  const sentinelRef = useRef(null)
  const query = useInfiniteQuery({
    queryKey: conversationKeys.list(portal, q, unread, label),
    queryFn: ({ pageParam }) => getConversations(portal, { q, unread, label, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last?.next ? pages.length + 1 : undefined),
    refetchInterval: live ? false : FALLBACK_POLL_MS,
  })
  const conversations = useMemo(
    () => query.data?.pages.flatMap((page) => page.results || []) || [],
    [query.data],
  )
  const trackedIds = useMemo(() => {
    const ids = conversations.slice(0, 20).map((item) => item.public_id)
    if (activeId && !ids.includes(activeId)) ids.unshift(activeId)
    return ids
  }, [activeId, conversations])
  useSyncConversationsPresence(portal, trackedIds)

  const handleWarm = useMemo(
    () => (id) => prefetchConversation(queryClient, portal, id),
    [portal, queryClient],
  )
  useIntersection(sentinelRef, () => query.fetchNextPage(), {
    rootRef: scrollRef,
    enabled: query.hasNextPage && !query.isFetchingNextPage,
  })

  return (
    <section className="pc-list" aria-label={m.connect_list_title()}>
      <div className="pc-list__head">
        <div className="pc-list__title-row">
          <h2 className="pc-list__title">{m.connect_list_title()}</h2>
          {extra}
        </div>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder={portal === 'employer' ? m.connect_list_search_employer() : m.connect_list_search_candidate()}
          aria-label={m.connect_list_search_label()}
        />
        <div className="pc-list__filters">
          <Tabs
            variant="pill"
            value={filter}
            onChange={setFilter}
            ariaLabel={m.connect_list_filter_label()}
            items={[
              { value: 'all', label: m.connect_list_filter_all() },
              { value: 'unread', label: m.connect_list_filter_unread() },
            ]}
          />
          <LabelFilter portal={portal} value={label} onChange={setLabelFilter} />
        </div>
      </div>
      <div ref={scrollRef} className="pc-list__scroll">
        {query.isPending && [0, 1, 2, 3, 4].map((key) => <SkeletonText key={key} avatar className="pc-list__skeleton" />)}
        {query.isError && (
          <div className="pc-note">
            <p>{m.connect_list_load_failed()}</p>
            <Button variant="link" onClick={() => query.refetch()}>{m.connect_retry()}</Button>
          </div>
        )}
        {query.isSuccess && conversations.length === 0 && (
          <p className="pc-note">{q || label ? m.connect_list_no_match() : unread ? m.connect_list_no_unread() : (emptyHint || m.connect_list_empty())}</p>
        )}
        {conversations.length > 0 && (
          <ul className="pc-list__items">
            {conversations.map((conversation) => (
              <ConversationRow
                key={conversation.public_id}
                portal={portal}
                conversation={conversation}
                active={conversation.public_id === activeId}
                onWarm={handleWarm}
              />
            ))}
          </ul>
        )}
        <div ref={sentinelRef} aria-hidden className="pc-list__sentinel" />
        {query.isFetchingNextPage && <SkeletonText avatar lines={1} className="pc-list__skeleton" />}
      </div>
    </section>
  )
}
