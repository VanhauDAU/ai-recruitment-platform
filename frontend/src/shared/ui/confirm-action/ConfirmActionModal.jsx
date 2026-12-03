import { useRef } from 'react'
import { m } from '@/shared/config/i18n'
import Button from '@/shared/ui/core/Button'
import Dialog from '@/shared/ui/core/Dialog'

/**
 * Hộp xác nhận nhị phân dùng chung (ARCHITECTURE — Xác nhận hành động). Dùng qua
 * `ConfirmAction` hoặc `useConfirmAction`; component này chỉ vẽ. Đang xác nhận thì khóa
 * nút và chặn đóng. `onDismiss` (bấm nền, Esc, nút X) khác `onCancel` (nút hủy) khi nút hủy
 * cũng là một thay đổi dữ liệu. `cancelText={null}` bỏ nút hủy (hộp chỉ thông báo, một nút đồng ý).
 */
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
