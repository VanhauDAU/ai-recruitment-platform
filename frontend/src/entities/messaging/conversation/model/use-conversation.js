import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import {
  getConversation,
  getConversationMessages,
  getConversationsPresence,
} from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { findCachedConversation } from './conversation-list'
import { mergeMessages, reconcileLatest } from './messages'

const PRESENCE_SYNC_MS = 45_000
const PREFETCH_STALE_MS = 20_000

function readConversationFromLists(queryClient, portal, conversationId) {
  if (!conversationId) return undefined
  const entries = queryClient.getQueriesData({ queryKey: conversationKeys.lists(portal) })
  for (const [, data] of entries) {
    const found = findCachedConversation(data, conversationId)
    if (found) return found
  }
  return undefined
}

export function useConversation(portal, conversationId) {
  const queryClient = useQueryClient()
  return useQuery({
    queryKey: conversationKeys.detail(portal, conversationId),
    queryFn: () => getConversation(portal, conversationId),
    enabled: Boolean(conversationId),
    staleTime: 15_000,
    placeholderData: () => readConversationFromLists(queryClient, portal, conversationId),
    retry: (count, error) => count < 2 && ![403, 404].includes(error?.response?.status),
  })
}

export function prefetchConversation(queryClient, portal, conversationId) {
  if (!portal || !conversationId) return
  const detailKey = conversationKeys.detail(portal, conversationId)
  const messagesKey = conversationKeys.messages(portal, conversationId)
  queryClient.prefetchQuery({
    queryKey: detailKey,
    queryFn: () => getConversation(portal, conversationId),
    staleTime: PREFETCH_STALE_MS,
  })
  queryClient.prefetchQuery({
    queryKey: messagesKey,
    queryFn: async () => reconcileLatest(
      queryClient.getQueryData(messagesKey),
      await getConversationMessages(portal, conversationId),
    ),
    staleTime: PREFETCH_STALE_MS,
  })
}

function withCounterpartPresence(conversation, presence) {
  if (!conversation || !presence) return conversation
  const current = conversation.counterpart || {}
  const nextOnline = Boolean(presence.online)
  const nextActive = presence.last_active_at ?? current.last_active_at ?? null
  if (current.online === nextOnline && current.last_active_at === nextActive) {
    return conversation
  }
  return {
    ...conversation,
    counterpart: { ...current, online: nextOnline, last_active_at: nextActive },
  }
}

export function patchConversationPresence(queryClient, portal, presenceById) {
  const ids = Object.keys(presenceById || {})
  if (!ids.length) return
  for (const id of ids) {
    queryClient.setQueryData(
      conversationKeys.detail(portal, id),
      (detail) => withCounterpartPresence(detail, presenceById[id]),
    )
  }
  queryClient.setQueriesData({ queryKey: conversationKeys.lists(portal) }, (data) => {
    if (!data?.pages) return data
    let changed = false
    const pages = data.pages.map((page) => {
      if (!page?.results) return page
      let pageChanged = false
      const results = page.results.map((row) => {
        const next = withCounterpartPresence(row, presenceById[row.public_id])
        if (next !== row) pageChanged = true
        return next
      })
      if (!pageChanged) return page
      changed = true
      return { ...page, results }
    })
    return changed ? { ...data, pages } : data
  })
}

export function useSyncConversationsPresence(portal, conversationIds = []) {
  const queryClient = useQueryClient()
  const key = conversationIds.slice(0, 25).join(',')
  useEffect(() => {
    if (!portal || !key) return undefined
    const ids = key.split(',')
    const tick = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      try {
        const map = await getConversationsPresence(portal, ids)
        patchConversationPresence(queryClient, portal, map)
      } catch {
        // Presence refresh is best-effort
      }
    }
    const timer = window.setInterval(tick, PRESENCE_SYNC_MS)
    return () => window.clearInterval(timer)
  }, [key, portal, queryClient])
}

export function storeThreadMessage(queryClient, portal, conversationId, message) {
  if (!message?.seq) return
  queryClient.setQueryData(
    conversationKeys.messages(portal, conversationId),
    (thread) => (thread ? { ...thread, messages: mergeMessages(thread.messages, [message]) } : thread),
  )
}
