import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { adminBlogKeys, saveAdminBlogDraft } from '@/entities/content/blog'
import { message } from '@/shared/lib/toast'
import { isBlogRevisionConflict } from './blog-save-error'
import { toFormValues, toPayload } from './editor-options'

const AUTOSAVE_DELAY_MS = 1500

/**
 * Tự lưu bản nháp 1,5 giây sau lần sửa cuối, kèm `base_revision` để server từ chối ghi đè khi bài
 * đã đổi ở phiên khác (`conflict` dừng tự lưu). Nạp lại form khi server có revision mới (lần đầu
 * tải, sau thao tác xuất bản/khôi phục…). `saveState`: saved | dirty | saving | error.
 */
export function useBlogAutosave({ form, publicId, post, canEdit }) {
  const queryClient = useQueryClient()
  const [saveState, setSaveState] = useState('saved')
  const [conflict, setConflict] = useState(false)
  const timer = useRef(null)
  const revision = useRef(1)
  const loadedKey = useRef(null)
  const version = post?.editable_version
  const enabled = Boolean(publicId) && canEdit && !conflict

  useEffect(() => {
    const key = post && `${post.public_id}:${version?.edit_revision}`
    if (!post || loadedKey.current === key) return
    form.reset(toFormValues(version))
    revision.current = version.edit_revision
    loadedKey.current = key
    setSaveState('saved')
  }, [form, post, version])

  const save = useMutation({
    mutationFn: (payload) => saveAdminBlogDraft(publicId, payload),
    onSuccess: (saved) => {
      revision.current = saved.editable_version.edit_revision
      loadedKey.current = `${saved.public_id}:${revision.current}`
      queryClient.setQueryData(adminBlogKeys.post(publicId), saved)
      setConflict(false)
      setSaveState('saved')
    },
    onError: (error) => {
      if (isBlogRevisionConflict(error)) setConflict(true)
      else message.error('Không thể autosave bài viết. Hãy thử lưu lại.')
      setSaveState('error')
    },
  })

  const saveNow = async ({ notify = false } = {}) => {
    if (!enabled) return null
    const values = form.getValues()
    if (!values.title?.trim()) {
      if (notify) {
        message.error('Nhập tiêu đề bài viết trước khi lưu.', { duration: 5000 })
        form.setFocus('title')
      }
      return null
    }
    clearTimeout(timer.current)
    setSaveState('saving')
    try {
      return await save.mutateAsync({ ...toPayload(values), base_revision: revision.current })
    } catch {
      return null
    }
  }

  const markDirty = () => {
    if (!enabled) return
    setSaveState('dirty')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS)
  }
  const onUserChange = useEffectEvent(markDirty)

  // Chỉ sửa của người dùng (`type: 'change'`) mới hẹn lưu; reset/setValue từ code thì không.
  useEffect(() => {
    const subscription = form.watch((_, { type }) => type === 'change' && onUserChange())
    return () => {
      subscription.unsubscribe()
      clearTimeout(timer.current)
    }
  }, [form])

  useEffect(() => {
    if (saveState !== 'saving') return undefined
    const warn = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  return { saveState, conflict, saving: save.isPending, saveNow, markDirty }
}
