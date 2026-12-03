import { m } from '@/shared/config/i18n'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'

const DANGER_ACTIONS = ['archive', 'discard-draft']

/** Xác nhận thao tác biên tập; gỡ bài bắt buộc nhập lý do (ghi vào lịch sử biên tập). */
export default function BlogActionDialog({ dialog }) {
  const { action, copy, form, loading, close, submit } = dialog
  return (
    <ActionDialog
      open={Boolean(action)}
      form={form}
      title={copy?.[0]}
      submitLabel={copy?.[2]}
      tone={DANGER_ACTIONS.includes(action) ? 'danger' : 'default'}
      loading={loading}
      onCancel={close}
      onSubmit={submit}
    >
      <p className="text-sm text-fg-muted">{copy?.[1]}</p>
      {action === 'archive' && <ReasonField maxLength={1000} placeholder={m.admin_blog_status_reason_placeholder()} />}
    </ActionDialog>
  )
}
