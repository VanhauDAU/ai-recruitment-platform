import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { reactToMessage } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { patchMessage } from './messages'

export const REACTION_EMOJIS = ['👍', '❤️', '😆', '😮', '😢', '🙏']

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
