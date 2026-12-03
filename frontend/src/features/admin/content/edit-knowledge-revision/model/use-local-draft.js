import { useEffect, useRef } from 'react'
import { formatDateTime } from '@/shared/lib/date-time'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'

/**
 * Bản cục bộ của trình soạn: mỗi lần người dùng gõ (watch `type === 'change'`, reset thì không) gọi
 * `onEdit` và ghi localStorage sau 400 ms; mở lại đúng phiên bản (`revisionToken`) thì hỏi khôi phục.
 * Đóng hộp hỏi vẫn giữ bản cục bộ; `clear()` xóa khi đã lưu lên máy chủ.
 */
export function useLocalDraft({ form, enabled, storageKey, revisionToken, onEdit }) {
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const timer = useRef(null)
  const asked = useRef(new Set())

  useEffect(() => {
    if (!enabled) return undefined
    const subscription = form.watch((_, { type }) => {
      if (type !== 'change') return
      onEdit()
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => {
        localStorage.setItem(storageKey, JSON.stringify({
          values: form.getValues(),
          revision_token: revisionToken,
          saved_at: new Date().toISOString(),
        }))
      }, 400)
    })
    return () => subscription.unsubscribe()
  }, [enabled, form, onEdit, revisionToken, storageKey])

  useEffect(() => {
    if (!enabled || asked.current.has(storageKey)) return
    const raw = localStorage.getItem(storageKey)
    if (!raw) return
    asked.current.add(storageKey)
    try {
      const local = JSON.parse(raw)
      if (!local?.values || local.revision_token !== revisionToken) return
      requestConfirmation({
        title: 'Khôi phục nội dung chưa lưu',
        description: `Bạn có muốn khôi phục bản cục bộ từ ${formatDateTime(local.saved_at)} không? Nếu đóng, bản cục bộ vẫn được giữ để bạn quyết định sau.`,
        confirmText: 'Khôi phục',
        cancelText: 'Đóng',
        onConfirm: () => {
          form.reset({ ...form.getValues(), ...local.values })
          onEdit()
        },
      })
    } catch {
      localStorage.removeItem(storageKey)
    }
  }, [enabled, form, onEdit, requestConfirmation, revisionToken, storageKey])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  return {
    confirmationModal,
    clear: () => {
      window.clearTimeout(timer.current)
      localStorage.removeItem(storageKey)
    },
  }
}
