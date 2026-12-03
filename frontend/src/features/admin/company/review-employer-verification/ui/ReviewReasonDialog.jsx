import { useEffect } from 'react'
import { useAppForm } from '@/shared/lib/forms'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

/**
 * Hộp nhập lý do cho quyết định cần giải thích với NTD (yêu cầu bổ sung, từ chối).
 * `state`: `{ title, target, decision, submitLabel }` hoặc null khi đóng; nơi gọi tự đóng
 * (đặt `state` về null) sau khi `onSubmit(reason)` lưu xong.
 */
export default function ReviewReasonDialog({ state, presets = [], loading, onCancel, onSubmit }) {
  const form = useAppForm({ defaultValues: { reason: '' } })
  useEffect(() => {
    if (state) form.reset({ reason: '' })
  }, [state, form])

  return (
    <ActionDialog
      form={form}
      loading={loading}
      open={Boolean(state)}
      onCancel={onCancel}
      onSubmit={(values) => onSubmit(values.reason.trim())}
      submitLabel={state?.submitLabel}
      target={state?.target}
      title={state?.title}
      tone={state?.decision === 'rejected' ? 'danger' : 'default'}
    >
      <ReasonField
        description="Nhà tuyển dụng sẽ thấy nội dung này để biết cần làm gì tiếp."
        label="Lý do / hướng dẫn"
        maxLength={2000}
        presets={presets}
      />
    </ActionDialog>
  )
}
