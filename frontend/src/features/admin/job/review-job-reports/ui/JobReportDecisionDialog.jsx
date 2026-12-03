import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

const COPY = {
  uphold: {
    title: 'Xác nhận báo cáo vi phạm',
    submit: 'Xác nhận vi phạm',
    description: 'Toàn bộ tin của tài khoản đã đăng tin sẽ mất huy hiệu xác thực.',
    danger: true,
  },
  dismiss: {
    title: 'Bác báo cáo',
    submit: 'Bác báo cáo',
    description: 'Báo cáo bị bác không ảnh hưởng đến huy hiệu xác thực.',
  },
  reverse: {
    title: 'Gỡ kết luận vi phạm',
    submit: 'Gỡ kết luận',
    description: 'Huy hiệu sẽ được khôi phục nếu người đăng vẫn đạt bốn tiêu chí còn lại.',
  },
}

/** Kết luận một báo cáo; gỡ kết luận bắt buộc ghi lý do cho nhật ký kiểm toán. */
export default function JobReportDecisionDialog({ decision, form, pending, onCancel, onSubmit }) {
  const copy = COPY[decision?.action] || COPY.reverse
  const reversing = decision?.action === 'reverse'

  return (
    <ActionDialog
      open={Boolean(decision)}
      form={form}
      title={copy.title}
      target={decision?.report.job_title}
      submitLabel={copy.submit}
      tone={copy.danger ? 'danger' : 'default'}
      loading={pending}
      onCancel={onCancel}
      onSubmit={(values) => onSubmit(values.note.trim())}
    >
      <p className="m-0 text-sm text-fg-muted">{copy.description}</p>
      <ReasonField
        name="note"
        label={reversing ? 'Lý do gỡ kết luận' : 'Ghi chú xử lý'}
        required={reversing}
        maxLength={1000}
        rows={4}
        placeholder="Ghi lại căn cứ để phục vụ kiểm tra sau này."
      />
    </ActionDialog>
  )
}
