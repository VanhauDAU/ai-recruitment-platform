import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import Button from './Button'
import Dialog from './Dialog'

/**
 * Xác nhận nhị phân. `onConfirm` trả Promise thì nút khóa tới khi xong và hộp thoại chỉ
 * đóng (`onClose`) khi thành công; lỗi để caller báo bằng toast. Hành động không hoàn tác
 * được dùng `danger`; nút an toàn mặc định là "Đóng" (ARCHITECTURE — Xác nhận hành động).
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel = m.ui_confirm(),
  cancelLabel = m.ui_close(),
  danger = false,
  onConfirm,
  onClose,
}) {
  const [pending, setPending] = useState(false)

  async function confirm() {
    setPending(true)
    try {
      await onConfirm?.()
      onClose?.()
    } catch {
      // Caller đã báo lỗi; giữ hộp thoại mở để thử lại.
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!pending}
      size="sm"
      title={title}
      description={description}
      footer={(
        <>
          <Button onClick={onClose} disabled={pending}>{cancelLabel}</Button>
          <Button variant="primary" danger={danger} loading={pending} onClick={confirm}>{confirmLabel}</Button>
        </>
      )}
    >
      {children}
    </Dialog>
  )
}
