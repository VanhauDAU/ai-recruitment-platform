import { useInfiniteQuery } from '@tanstack/react-query'
import { getConversationMedia } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'

export function useConversationMedia(portal, conversationId, tab, { enabled = true } = {}) {
  const query = useInfiniteQuery({
    queryKey: conversationKeys.media(portal, conversationId, tab),
    queryFn: ({ pageParam }) => getConversationMedia(portal, conversationId, { tab, before: pageParam, limit: 24 }),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => (lastPage?.has_more ? lastPage.next_before : undefined),
    enabled: Boolean(portal && conversationId && tab && enabled),
    staleTime: 30_000,
  })
  const items = query.data?.pages?.flatMap((page) => page.results || []) || []
  return { ...query, items }
}
