import { useAppForm } from '@/shared/lib/forms'
import { Checkbox, FormField } from '@/shared/ui/core'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

export default function RevertContentChangeDialog({ change, loading, onCancel, onSubmit }) {
  const form = useAppForm({ defaultValues: { reason: '', require_review: false } })
  return (
    <ActionDialog
      open={Boolean(change)}
      form={form}
      title="Hoàn tác thay đổi nội dung"
      target={change?.company.name}
      submitLabel="Hoàn tác"
      tone="danger"
      loading={loading}
      onCancel={onCancel}
      onSubmit={(values) => onSubmit({ reason: values.reason.trim(), requireReview: Boolean(values.require_review) })}
    >
      <p className="action-dialog__lead">
        Trang của {change?.company.name} trở lại nội dung trước thay đổi. Người sửa nhận thông báo kèm lý do.
      </p>
      <ReasonField label="Lý do" minLength={10} maxLength={500} />
      {!change?.company.content_review_required && (
        <FormField name="require_review" valueProp="checked">
          <Checkbox>Bật duyệt trước: các lần sửa sau của công ty phải chờ duyệt</Checkbox>
        </FormField>
      )}
    </ActionDialog>
  )
}
