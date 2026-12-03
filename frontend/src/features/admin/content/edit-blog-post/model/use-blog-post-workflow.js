import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { adminBlogKeys, createAdminBlogPost, invalidatePublicBlogCache, runAdminBlogAction } from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { getActionCopy, toPayload } from './editor-options'

/** Gộp lỗi kiểm tra thành một thông báo: một lỗi thì nói thẳng, nhiều lỗi thì liệt kê. */
function notifyInvalid(errors) {
  const messages = [...new Set(errors.map((error) => error?.message).filter(Boolean))]
  if (messages.length === 1) message.error(messages[0], { duration: 5000 })
  else if (messages.length > 1) message.error(`Vui lòng hoàn thiện: ${messages.join(' · ')}`, { duration: 6000 })
  else message.error('Vui lòng kiểm tra lại các trường bắt buộc.', { duration: 5000 })
}

/**
 * Luồng biên tập ngoài tự lưu: tạo bản nháp từ form mới, và các thao tác xuất bản / gỡ / khôi phục /
 * hủy bản nháp qua hộp xác nhận (gỡ bài bắt buộc lý do). Trước khi xuất bản phải hợp lệ; có thay
 * đổi chưa lưu thì lưu trước.
 */
export function useBlogPostWorkflow({ form, publicId, post, autosave }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [action, setAction] = useState(null)
  const reasonForm = useAppForm({ defaultValues: { reason: '' } })

  const validate = async () => {
    const valid = await form.trigger(undefined, { shouldFocus: true })
    // `form.formState` là ảnh chụp của lần render trước; getFieldState đọc lỗi vừa kiểm tra.
    if (!valid) notifyInvalid(Object.keys(form.getValues()).map((name) => form.getFieldState(name).error))
    return valid
  }

  const create = useMutation({
    mutationFn: createAdminBlogPost,
    onSuccess: (created) => {
      message.success('Đã tạo bản nháp bài viết.')
      navigate(adminPath(`/blog/${created.public_id}/chinh-sua`), { replace: true })
    },
    onError: (error) => message.error(getApiErrorMessage(error, 'Không thể tạo bản nháp. Hãy kiểm tra các trường bắt buộc.')),
  })

  const closeAction = () => {
    setAction(null)
    reasonForm.reset()
  }
  const run = useMutation({
    mutationFn: ({ name, note }) => runAdminBlogAction(publicId, name, { note }),
    onSuccess: (saved, { name }) => {
      queryClient.setQueryData(adminBlogKeys.post(publicId), saved)
      queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
      invalidatePublicBlogCache(saved.slug)
      closeAction()
      message.success(`${getActionCopy(name, post?.editorial_state)[2]} thành công.`)
    },
    onError: (error) => message.error(getApiErrorMessage(error, m.admin_blog_action_failed())),
  })

  const startAction = async (name) => {
    if (name === 'publish' && !await validate()) return
    if (autosave.saveState === 'dirty' && !await autosave.saveNow()) return
    if (!autosave.saving) setAction(name)
  }

  return {
    createDraft: async () => {
      if (await validate()) create.mutate(toPayload(form.getValues()))
    },
    creating: create.isPending,
    startAction,
    dialog: {
      action,
      copy: action ? getActionCopy(action, post?.editorial_state) : null,
      form: reasonForm,
      loading: run.isPending,
      close: () => !run.isPending && closeAction(),
      submit: ({ reason }) => run.mutate({ name: action, note: reason.trim() }),
    },
  }
}
