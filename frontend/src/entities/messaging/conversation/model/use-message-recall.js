import { useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { recallMessage } from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'
import { replaceMessage } from './messages'

// Khớp `RECALL_WINDOW_SECONDS` và `RECALLABLE_KINDS` ở backend (apps/messaging).
export const RECALL_WINDOW_MS = 60_000
const RECALLABLE_KINDS = new Set(['text', 'job', 'cv', 'file', 'image'])

/** Milliseconds left to recall my delivered message (0 when it can no longer be recalled). */
export function recallTimeLeft(message, now = Date.now()) {
  if (!message?.mine || !message.public_id || message.recalled || message.erased) return 0
  if (!RECALLABLE_KINDS.has(message.kind)) return 0
  const sentAt = Date.parse(message.created_at)
  return Number.isNaN(sentAt) ? 0 : Math.max(0, sentAt + RECALL_WINDOW_MS - now)
}

/**
 * `recall(message)` unsends my message for both sides. The server copy replaces
 * the bubble at once (the socket's `chat.message.updated` brings the same copy);
 * a failure — usually the 60-second window has passed — shows the server reason.
 */
export function useMessageRecall(portal, conversationId) {
  const queryClient = useQueryClient()
  return useCallback(async (message) => {
    try {
      const updated = await recallMessage(portal, conversationId, message.public_id)
      queryClient.setQueryData(conversationKeys.messages(portal, conversationId), (thread) => replaceMessage(thread, updated))
    } catch (error) {
      toast.error(getApiErrorMessage(error, m.connect_recall_failed()))
    }
  }, [conversationId, portal, queryClient])
}
