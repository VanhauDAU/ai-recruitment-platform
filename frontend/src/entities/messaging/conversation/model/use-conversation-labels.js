import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createConversationLabel,
  deleteConversationLabel,
  getConversationLabels,
  setConversationLabels,
  updateConversationLabel,
} from '../api/conversation.api'
import { conversationKeys } from '../api/conversation.keys'

export const LABEL_COLORS = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink']

export function useConversationLabels(portal, { enabled = true } = {}) {
  return useQuery({
    queryKey: conversationKeys.labels(portal),
    queryFn: () => getConversationLabels(portal),
    select: (data) => (Array.isArray(data) ? data : []),
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** Tạo/sửa/xóa nhãn; sửa hay xóa thì làm mới danh sách và chi tiết hội thoại đang mang nhãn. */
export function useManageConversationLabels(portal) {
  const queryClient = useQueryClient()
  const refresh = (all) => queryClient.invalidateQueries({ queryKey: all ? conversationKeys.all(portal) : conversationKeys.labels(portal) })
  return {
    create: useMutation({ mutationFn: (payload) => createConversationLabel(portal, payload), onSuccess: () => refresh(false) }),
    update: useMutation({ mutationFn: ({ labelId, ...payload }) => updateConversationLabel(portal, labelId, payload), onSuccess: () => refresh(true) }),
    remove: useMutation({ mutationFn: (labelId) => deleteConversationLabel(portal, labelId), onSuccess: () => refresh(true) }),
  }
}

export function useAssignConversationLabels(portal, conversationId) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (labelIds) => setConversationLabels(portal, conversationId, labelIds),
    onSuccess: (labels) => {
      queryClient.setQueryData(conversationKeys.detail(portal, conversationId), (conversation) => (conversation ? { ...conversation, labels } : conversation))
      queryClient.invalidateQueries({ queryKey: conversationKeys.lists(portal) })
    },
  })
}
