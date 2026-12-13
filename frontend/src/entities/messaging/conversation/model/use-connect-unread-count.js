import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { useRealtimeEvents, useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { announceNotice } from '@/shared/lib/incoming-notice'
import { unlockSoundOnInteraction } from '@/shared/lib/sound-player'
import { getConversationUnreadCount } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { connectPath } from '../lib/connect-paths'
import { messagePreview } from '../lib/message-labels'
import { isConversationInView } from './active-conversation'
import { findCachedConversation } from './conversation-list'
import { playIncomingMessageSound } from './message-sound'
import { useOpenConnect } from './use-open-connect'

const FALLBACK_POLL_MS = 60_000
const TOAST_PREVIEW_CHARS = 80
const BADGE_EVENTS = new Set(['chat.message.created', 'chat.read'])

function counterpartName(queryClient, portal, conversationId) {
  for (const [, data] of queryClient.getQueriesData({ queryKey: conversationKeys.lists(portal) })) {
    const conversation = findCachedConversation(data, conversationId)
    if (conversation) return conversation.counterpart?.name || ''
  }
  return queryClient.getQueryData(conversationKeys.detail(portal, conversationId))?.counterpart?.name || ''
}

export function useConnectUnreadCount(portal, { enabled = true, user } = {}) {
  const queryClient = useQueryClient()
  const openConnect = useOpenConnect(portal)
  const live = useRealtimeOpen()
  const query = useQuery({
    queryKey: conversationKeys.unread(portal),
    queryFn: () => getConversationUnreadCount(portal),
    enabled,
    refetchInterval: live ? false : FALLBACK_POLL_MS,
  })
  const accountId = user?.public_id
  const volume = enabled && user?.message_sound_enabled !== false && !user?.message_sound_do_not_disturb
    ? (user?.message_sound_volume ?? 50) / 100
    : 0
  const canArmAudio = Boolean(enabled && accountId)
  const sound = useRef(null)

  useEffect(() => {
    sound.current = { accountId, volume }
    return () => { sound.current = null }
  }, [accountId, volume])

  useEffect(() => canArmAudio ? unlockSoundOnInteraction() : undefined, [canArmAudio])

  useRealtimeEvents((event) => {
    if (event.type !== 'connected' && !BADGE_EVENTS.has(event.type)) return
    queryClient.invalidateQueries({ queryKey: conversationKeys.unread(portal) })
    const incoming = event.type === 'chat.message.created' ? event.message : null
    if (!incoming || incoming.mine !== false || incoming.kind === 'system') return
    playIncomingMessageSound(incoming, accountId, () => (
      sound.current?.accountId === accountId ? sound.current?.volume : 0
    ))
    if (isConversationInView(event.conversation)) return
    const name = counterpartName(queryClient, portal, event.conversation)
    const preview = messagePreview(incoming)
    const text = preview.length > TOAST_PREVIEW_CHARS ? `${preview.slice(0, TOAST_PREVIEW_CHARS)}…` : preview
    announceNotice({
      id: incoming.public_id,
      title: name ? m.connect_toast_message({ name, text }) : m.connect_toast_message_generic({ text }),
      path: connectPath(portal, event.conversation),
      onOpen: () => openConnect(event.conversation),
      sound: null,
    })
  }, { enabled })

  return query.data?.count || 0
}
