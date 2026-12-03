import { useAppForm } from '@/shared/lib/forms'
import { Checkbox, FormField } from '@/shared/ui/core'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

const ACTION_COPY = {
  uphold: {
    title: 'Xác nhận báo cáo vi phạm',
    okText: 'Xác nhận vi phạm',
    description: 'Báo cáo được ghi nhận là vi phạm đã xác nhận. Trang công ty chỉ bị tạm ẩn khi bạn chọn bên dưới.',
    noteLabel: 'Ghi chú xử lý',
  },
  dismiss: {
    title: 'Bác báo cáo',
    okText: 'Bác báo cáo',
    description: 'Báo cáo bị bác không ảnh hưởng đến trang công ty.',
    noteLabel: 'Ghi chú xử lý',
  },
  reverse: {
    title: 'Gỡ kết luận',
    okText: 'Gỡ kết luận',
    description: 'Báo cáo quay lại hàng chờ xử lý. Việc này không tự khôi phục trang công ty đang tạm ẩn; khôi phục hiển thị tại tab Trang công khai của công ty.',
    noteLabel: 'Lý do gỡ kết luận',
  },
}

/** Hộp thoại kết luận một báo cáo công ty; nơi dùng đổi `key` mỗi lần mở để form mới. */
export default function CompanyReportDecisionDialog({ decision, onCancel, onSubmit, pending }) {
  const form = useAppForm({ defaultValues: { note: '', apply_hold: false } })
  const { action, open, report } = decision
  const copy = ACTION_COPY[action]

  return (
    <ActionDialog
      open={open}
      form={form}
      title={copy.title}
      target={report?.company.display_name}
      submitLabel={copy.okText}
      tone={action === 'uphold' ? 'danger' : 'default'}
      loading={pending}
      onCancel={onCancel}
      onSubmit={(values) => onSubmit({ note: values.note.trim(), applyHold: Boolean(values.apply_hold) })}
    >
      <p className="action-dialog__lead">{copy.description}</p>
      <ReasonField name="note" label={copy.noteLabel} maxLength={1000} placeholder="Ghi lại căn cứ để phục vụ kiểm tra sau này." rows={4} />
      {action === 'uphold' && !report?.company.content_policy_hold && (
        <FormField name="apply_hold" valueProp="checked">
          <Checkbox>Đồng thời tạm ẩn trang công ty</Checkbox>
        </FormField>
      )}
    </ActionDialog>
  )
}
