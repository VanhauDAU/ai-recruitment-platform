import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { message as toast } from '@/shared/lib/toast'
import { reactToMessage } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { patchMessage } from './messages'

// Khớp `REACTION_EMOJIS` ở backend (apps/messaging/domain/rules.py).
export const REACTION_EMOJIS = ['👍', '❤️', '😆', '😮', '😢', '🙏']

/**
 * `react(message, emoji)` sets my reaction at once; picking my current emoji
 * removes it. The server copy arrives as `chat.message.updated`, so a success
 * changes nothing here (avoids a late response overwriting a newer pick); a
 * failure restores the previous reaction.
 */
export function useMessageReaction(portal, conversationId) {
  const queryClient = useQueryClient()
  return useCallback(async (message, emoji) => {
    const key = conversationKeys.messages(portal, conversationId)
    const previous = message.my_reaction || ''
    const next = previous === emoji ? '' : emoji
    queryClient.setQueryData(key, (thread) => patchMessage(thread, message.public_id, { my_reaction: next }))
    try {
      await reactToMessage(portal, conversationId, message.public_id, next)
    } catch (error) {
      queryClient.setQueryData(key, (thread) => patchMessage(thread, message.public_id, { my_reaction: previous }))
      toast.error(getApiErrorMessage(error, m.connect_reaction_failed()))
    }
  }, [conversationId, portal, queryClient])
}
