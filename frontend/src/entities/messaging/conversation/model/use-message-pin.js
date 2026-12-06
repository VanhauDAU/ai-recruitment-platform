import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { pinMessage } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { replaceMessage } from './messages'

export function useMessagePin(portal, conversationId) {
  const queryClient = useQueryClient()
  return useCallback(async (messageId, pinned) => {
    if (!messageId) return null
    try {
      const updated = await pinMessage(portal, conversationId, messageId, pinned)
      queryClient.setQueryData(
        conversationKeys.messages(portal, conversationId),
        (thread) => replaceMessage(thread, updated),
      )
      queryClient.invalidateQueries({ queryKey: conversationKeys.detail(portal, conversationId) })
      return updated
    } catch (error) {
      toast.error(getApiErrorMessage(error, m.connect_pin_failed()))
      return null
    }
  }, [conversationId, portal, queryClient])
}
