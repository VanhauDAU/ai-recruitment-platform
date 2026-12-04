import { useRef } from 'react'
import { m } from '@/shared/config/i18n'
import Button from '@/shared/ui/core/Button'
import Dialog from '@/shared/ui/core/Dialog'

export default function ConfirmActionModal({
  cancelText = m.ui_close(),
  children,
  className,
  confirmDisabled = false,
  confirmLoading = false,
  confirmText = m.ui_confirm(),
  danger = false,
  description,
  onCancel,
  onConfirm,
  onDismiss,
  open,
  title,
}) {
  const cancelRef = useRef(null)
  const cancel = onCancel || onDismiss
  const dismiss = onDismiss || onCancel
  const body = description ?? children

  return (
    <Dialog
      open={Boolean(open)}
      onClose={dismiss}
      dismissible={!confirmLoading}
      size="sm"
      centered
      initialFocus={cancelRef}
      title={title}
      className={className}
      footer={(
        <>
          {cancelText !== null && <Button ref={cancelRef} disabled={confirmLoading} onClick={cancel}>{cancelText}</Button>}
          <Button variant="primary" danger={danger} disabled={confirmDisabled} loading={confirmLoading} onClick={onConfirm}>
            {confirmText}
          </Button>
        </>
      )}
    >
      {body !== undefined && body !== null && <div className="ds-dialog__description">{body}</div>}
    </Dialog>
  )
}
