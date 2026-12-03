import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { adminBlogKeys, invalidatePublicBlogCache, runAdminBlogAction } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { POST_STATUS_ACTIONS } from './post-status'

/**
 * Đổi trạng thái một hoặc nhiều bài: mở hộp xác nhận (`request`), gửi song song từng bài và báo
 * số bài thành công khi có bài lỗi. `onDone` chạy sau khi xử lý xong (bỏ chọn dòng).
 */
export function usePostStatusAction({ onDone } = {}) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(null)
  const form = useAppForm({ defaultValues: { reason: '' } })

  const close = () => {
    setPending(null)
    form.reset()
  }

  const mutation = useMutation({
    mutationFn: async ({ posts, action, note }) => {
      const results = await Promise.allSettled(posts.map((post) => runAdminBlogAction(post.public_id, action.action, { note })))
      return results.map((result, index) => ({ ...result, post: posts[index] }))
    },
    onSuccess: async (results, { posts, action }) => {
      const failed = results.filter((result) => result.status === 'rejected')
      results.forEach((result) => result.status === 'fulfilled' && invalidatePublicBlogCache(result.value.slug || result.post.slug))
      await queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
      close()
      onDone?.()
      if (failed.length) {
        const reason = getApiErrorMessage(failed[0].reason, m.admin_blog_status_failed())
        message.error(m.admin_blog_status_partial({ done: results.length - failed.length, total: posts.length, reason }), { duration: 6000 })
      } else if (posts.length > 1) {
        message.success(`${action.successPrefix} ${posts.length} bài viết.`)
      } else {
        message.success(`${action.confirmText} thành công.`)
      }
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_blog_status_failed()), { duration: 5000 }),
  })

  const request = (posts, actionName) => {
    const action = POST_STATUS_ACTIONS.find((item) => item.action === actionName)
    if (!action || !posts.length || !posts.every((post) => post.allowed_actions?.includes(actionName))) return
    form.reset()
    setPending({ posts, action })
  }

  return {
    form,
    pending,
    request,
    close: () => !mutation.isPending && close(),
    loading: mutation.isPending,
    submit: ({ reason }) => mutation.mutate({ ...pending, note: reason.trim() }),
  }
}
