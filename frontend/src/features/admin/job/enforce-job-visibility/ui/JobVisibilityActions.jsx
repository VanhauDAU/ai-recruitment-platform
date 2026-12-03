import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import {
  adminJobKeys,
  decideAdminJob,
  JOB_DECISION_REASONS,
  JOB_FIXABLE_REASONS,
} from '@/entities/job/admin-job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { Button, FormField, Select } from '@/shared/ui/core'

const ACTION_COPY = {
  hide: { button: 'Tạm ẩn tin', title: 'Tạm ẩn tin tuyển dụng', note: 'Ghi chú tạm ẩn', done: 'Đã tạm ẩn tin khỏi các bề mặt công khai.' },
  request_changes: {
    button: 'Yêu cầu chỉnh sửa',
    title: 'Yêu cầu nhà tuyển dụng chỉnh sửa tin',
    note: 'Nội dung cần chỉnh sửa (gửi cho nhà tuyển dụng)',
    done: 'Đã tạm ẩn tin và gửi yêu cầu chỉnh sửa cho nhà tuyển dụng.',
  },
  restore: { button: 'Khôi phục hiển thị', title: 'Khôi phục hiển thị tin', note: 'Lý do khôi phục', done: 'Đã khôi phục hiển thị tin tuyển dụng.' },
}

const HOLD_OPTIONS = [
  { value: 'manual_review', label: 'Tạm giữ để kiểm tra thêm' },
  { value: 'confirmed_violation', label: 'Vi phạm đã xác nhận' },
]
const DEFAULT_VALUES = { hold: 'manual_review', reason_code: '', note: '' }

/** Tạm ẩn / yêu cầu sửa / khôi phục một tin; gửi kèm `review_token` để khóa theo phiên bản đang xem. */
export default function JobVisibilityActions({ job }) {
  const queryClient = useQueryClient()
  const [action, setAction] = useState('')
  const form = useAppForm({ defaultValues: DEFAULT_VALUES })
  const available = ['hide', 'request_changes', 'restore'].filter((key) => job.state_actions?.includes(key))
  const copy = ACTION_COPY[action] || ACTION_COPY.restore

  const mutation = useMutation({
    mutationFn: (payload) => decideAdminJob(job.public_id, {
      ...payload,
      review_token: job.review_token,
    }),
    onSuccess: (updated, payload) => {
      queryClient.setQueryData(adminJobKeys.detail(job.public_id), updated)
      queryClient.invalidateQueries({ queryKey: adminJobKeys.lists() })
      queryClient.invalidateQueries({ queryKey: adminJobKeys.summary })
      message.success(ACTION_COPY[payload.action].done)
      closeDialog()
    },
    onError: (error) => {
      if (error?.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: adminJobKeys.detail(job.public_id) })
      }
      if (!applyServerErrors(form, error, { fields: ['hold', 'reason_code', 'note'] }).length) {
        message.error(getApiErrorMessage(error, 'Không thể cập nhật phạm vi hiển thị tin.'))
      }
    },
  })

  function openDialog(next) {
    form.reset(DEFAULT_VALUES)
    setAction(next)
  }

  function closeDialog() {
    form.reset(DEFAULT_VALUES)
    setAction('')
  }

  function submit(values) {
    mutation.mutate({
      action,
      ...(action === 'hide' && { hold: values.hold }),
      ...(action !== 'restore' && { reason_code: values.reason_code }),
      note: values.note.trim(),
    })
  }

  if (!available.length) return null

  return (
    <>
      {available.map((key) => (
        <Button key={key} size="sm" danger={key === 'hide'} onClick={() => openDialog(key)}>{ACTION_COPY[key].button}</Button>
      ))}
      <ActionDialog
        open={Boolean(action)}
        form={form}
        title={copy.title}
        target={job.title}
        submitLabel={copy.button}
        tone={action === 'hide' ? 'danger' : 'default'}
        loading={mutation.isPending}
        onCancel={closeDialog}
        onSubmit={submit}
      >
        {action === 'hide' && (
          <FormField name="hold" label="Mức tạm giữ" rules={{ required: true }}>
            <Select options={HOLD_OPTIONS} />
          </FormField>
        )}
        {action && action !== 'restore' && (
          <FormField name="reason_code" label="Căn cứ xử lý" rules={{ required: 'Chọn căn cứ xử lý.' }}>
            <Select
              options={action === 'request_changes' ? JOB_FIXABLE_REASONS : JOB_DECISION_REASONS}
              placeholder="Chọn căn cứ"
            />
          </FormField>
        )}
        <ReasonField name="note" label={copy.note} maxLength={3000} rows={4} />
      </ActionDialog>
    </>
  )
}
