import { arrayMove } from '@dnd-kit/sortable'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { invalidatePublicBlogCache } from '@/entities/content/blog'
import { toast } from '@/shared/lib/toast'

/**
 * Đổi thứ tự lạc quan cho danh sách kéo thả: ghi ngay vào cache (đánh lại `order`), gửi thứ tự
 * mới lên server (rồi làm mới blog công khai), lỗi thì trả cache về thứ tự cũ.
 */
export function useSortableReorder({ queryKey, rows, save, successMessage, errorMessage }) {
  const queryClient = useQueryClient()
  const [saving, setSaving] = useState(false)

  const reorder = async (activeId, overId) => {
    const from = rows.findIndex((item) => item.public_id === activeId)
    const to = rows.findIndex((item) => item.public_id === overId)
    if (saving || from < 0 || to < 0 || from === to) return
    const next = arrayMove(rows, from, to).map((item, index) => ({ ...item, order: index + 1 }))
    queryClient.setQueryData(queryKey, next)
    setSaving(true)
    try {
      await save(next.map((item) => item.public_id))
      invalidatePublicBlogCache(queryClient)
      toast.success(successMessage)
    } catch {
      queryClient.setQueryData(queryKey, rows)
      toast.error(errorMessage)
    } finally {
      setSaving(false)
    }
  }

  return { reorder, saving }
}
