import { useId } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { Button, Dialog } from '@/shared/ui/core'
import './action-dialog.css'

/**
 * Hộp xử lý của quản trị khi hành động cần nhập (lý do, bằng chứng) hoặc cần xem tác động trước
 * khi xác nhận. Câu hỏi có/không vẫn dùng ConfirmActionModal. Hộp này giữ bố cục chung: tiêu đề +
 * đối tượng (`target`), thân cuộn, "Hủy" + nút chính ghi đúng động từ, Ctrl/⌘+Enter để gửi, dưới
 * 640px thành bottom sheet.
 *
 * Có `form` (từ `useAppForm`) thì thân là form của nó: nút chính và Ctrl+Enter chạy
 * `form.handleSubmit(onSubmit)` nên `onSubmit` nhận giá trị đã kiểm tra. Không có `form` thì
 * `onSubmit()` được gọi thẳng.
 */
export default function ActionDialog({
  cancelLabel = m.common_action_cancel(),
  children,
  form,
  loading = false,
  onCancel,
  onSubmit,
  open,
  size = 'md',
  submitDisabled = false,
  submitLabel,
  target,
  title,
  tone = 'default',
}) {
  const formId = useId()
  const run = (event) => {
    event?.preventDefault()
    if (loading || submitDisabled) return
    if (form) form.handleSubmit((values) => onSubmit?.(values))()
    else onSubmit?.()
  }
  const onKeyDown = (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) run(event)
  }

  return (
    <Dialog
      open={Boolean(open)}
      onClose={onCancel}
      dismissible={!loading}
      size={size}
      title={title}
      description={target && <span className="action-dialog__target">{target}</span>}
      footerStart={<span className="action-dialog__hint" aria-hidden>{m.common_dialog_submit_hint()}</span>}
      footer={(
        <>
          <Button disabled={loading} onClick={onCancel}>{cancelLabel}</Button>
          <Button
            variant="primary"
            danger={tone === 'danger'}
            disabled={submitDisabled}
            loading={loading}
            {...(form ? { type: 'submit', form: formId } : { onClick: run })}
          >
            {submitLabel}
          </Button>
        </>
      )}
    >
      {form ? (
        <FormProvider {...form}>
          <form id={formId} noValidate className="action-dialog__body" onSubmit={run} onKeyDown={onKeyDown}>
            {children}
          </form>
        </FormProvider>
      ) : (
        <div className="action-dialog__body" onKeyDown={onKeyDown}>{children}</div>
      )}
    </Dialog>
  )
}
