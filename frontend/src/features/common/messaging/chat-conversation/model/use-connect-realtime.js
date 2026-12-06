import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import {
  applyIncomingMessage,
  conversationKeys,
  isConversationInView,
  patchConversationPresence,
  portalRole,
  replaceMessage,
} from '@/entities/messaging/conversation'
import { useRealtimeEvents } from '@/shared/api/use-realtime'
import { applyReadEvent, listsAfterMessage, TYPING_VISIBLE_MS } from './realtime-sync'
import { fillThreadGap } from './thread-sync'

export function useConnectRealtime({ portal, activeId }) {
  const queryClient = useQueryClient()
  const [typing, setTyping] = useState(null)
  const typingUntilRef = useRef(0)

  useEffect(() => {
    if (!typing) return undefined
    let timer
    const expire = () => {
      const left = typingUntilRef.current - Date.now()
      if (left > 0) timer = window.setTimeout(expire, left)
      else setTyping(null)
    }
    expire()
    return () => window.clearTimeout(timer)
  }, [typing])

  useRealtimeEvents((event) => {
    const conversationId = event.conversation
    const listFilter = { queryKey: conversationKeys.lists(portal) }
    if (event.type === 'connected') {
      queryClient.invalidateQueries({ queryKey: conversationKeys.all(portal) })
      if (activeId) fillThreadGap(queryClient, portal, activeId)
      return
    }
    if (!conversationId) return
    if (event.type === 'chat.message.created' && event.message) {
      const threadKey = conversationKeys.messages(portal, conversationId)
      const { thread, gap } = applyIncomingMessage(queryClient.getQueryData(threadKey), event.message)
      if (gap) fillThreadGap(queryClient, portal, conversationId)
      else if (thread) queryClient.setQueryData(threadKey, thread)
      const { updates, missing } = listsAfterMessage(
        queryClient.getQueriesData(listFilter),
        conversationId,
        event.message,
        { unreadCount: event.unread_count, open: isConversationInView(conversationId) },
      )
      updates.forEach(([key, data]) => queryClient.setQueryData(key, data))
      if (missing) queryClient.invalidateQueries(listFilter)
      if (!event.message.mine) {
        patchConversationPresence(queryClient, portal, {
          [conversationId]: { online: true, last_active_at: event.message.created_at || new Date().toISOString() },
        })
        queryClient.invalidateQueries({ queryKey: conversationKeys.detail(portal, conversationId) })
        setTyping((current) => (current === conversationId ? null : current))
      }
      if (
        event.message.kind === 'image'
        || event.message.kind === 'file'
        || event.message.kind === 'cv'
        || /(?:https?:\/\/|www\.)/i.test(event.message.body || '')
      ) {
        queryClient.invalidateQueries({ queryKey: conversationKeys.mediaAll(portal, conversationId) })
      }
      return
    }
    if (event.type === 'chat.message.updated' && event.message) {
      queryClient.setQueryData(
        conversationKeys.messages(portal, conversationId),
        (thread) => replaceMessage(thread, event.message),
      )
      if (event.message.recalled) {
        queryClient.invalidateQueries(listFilter)
        queryClient.invalidateQueries({ queryKey: conversationKeys.mediaAll(portal, conversationId) })
      }
      return
    }
    if (event.type === 'chat.read') {
      const detailKey = conversationKeys.detail(portal, conversationId)
      const next = applyReadEvent(
        { detail: queryClient.getQueryData(detailKey), lists: queryClient.getQueriesData(listFilter), myRole: portalRole(portal) },
        event,
      )
      if (next.mine) next.lists.forEach(([key, data]) => data && queryClient.setQueryData(key, data))
      else {
        patchConversationPresence(queryClient, portal, {
          [conversationId]: { online: true, last_active_at: new Date().toISOString() },
        })
        if (next.detail) queryClient.setQueryData(detailKey, next.detail)
      }
      return
    }
    if (event.type === 'chat.conversation.updated') {
      queryClient.invalidateQueries(listFilter)
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail(portal, conversationId) })
      return
    }
    if (event.type === 'chat.typing') {
      patchConversationPresence(queryClient, portal, {
        [conversationId]: { online: true, last_active_at: new Date().toISOString() },
      })
      typingUntilRef.current = Date.now() + TYPING_VISIBLE_MS
      setTyping(conversationId)
    }
  })

  return typing
}
