import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { applicationKeys, replaceApplicationInPage, updateApplicationAssessment } from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Field, Textarea } from '@/shared/ui/core'

const SAVE_DELAY = 1200

/**
 * Ghi chú riêng của người phụ trách (ứng viên và người chấm không thấy); tự lưu sau khi
 * ngừng gõ hoặc khi rời ô. Gắn `key={public_id}` để làm mới theo từng hồ sơ.
 */
export default function PrivateNoteField({ application }) {
  const queryClient = useQueryClient()
  const [value, setValue] = useState(application.employer_note || '')
  const [saved, setSaved] = useState(application.employer_note || '')
  const timer = useRef(null)
  const mutation = useMutation({
    mutationFn: (note) => updateApplicationAssessment(application.public_id, { employer_note: note }),
    onSuccess: (updated) => {
      setSaved(updated.employer_note || '')
      queryClient.setQueriesData({ queryKey: applicationKeys.recruiterLists() }, (page) => replaceApplicationInPage(page, updated))
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_workspace_app_assessment_save_error())),
  })
  const { mutate } = mutation

  const flush = (note = value) => {
    clearTimeout(timer.current)
    if (note !== saved) mutate(note)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  const status = mutation.isPending
    ? m.review_note_saving()
    : value === saved && mutation.isSuccess ? m.review_note_saved() : undefined

  return (
    <Field description={status}>
      <Textarea
        aria-label={m.review_note_label()}
        rows={5}
        maxLength={5000}
        value={value}
        placeholder={m.employer_workspace_app_internal_note_placeholder()}
        onChange={(event) => {
          const note = event.target.value
          setValue(note)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => flush(note), SAVE_DELAY)
        }}
        onBlur={() => flush()}
      />
    </Field>
  )
}
