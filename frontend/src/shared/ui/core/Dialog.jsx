import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { IconButton } from './Button'
import { FieldContext } from './field-context'
import './button.css'
import './dialog.css'

/**
 * Hộp thoại giữa màn (dưới 640px thành bottom sheet). `open` + `onClose`; `footer` là
 * hàng nút (nút chính đặt cuối). `size`: sm 400, md 480, lg 640, xl 880. `dismissible=false`
 * chặn đóng bằng bấm nền/Escape khi đang gửi. Không có `title` (nội dung tự có tiêu đề) thì
 * truyền `label` làm tên truy cập; nút đóng nổi ở góc. `closable={false}` ẩn nút đóng (vẫn đóng được
 * bằng nền/Escape nếu `dismissible`).
 */
export default function Dialog({
  open,
  onClose,
  title,
  label,
  description,
  footer,
  footerStart,
  size = 'md',
  dismissible = true,
  closable = true,
  centered = false,
  initialFocus,
  className,
  bodyClassName,
  children,
}) {
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) return
        if (!dismissible && details?.reason !== 'close-press') return
        onClose?.()
      }}
    >
      <BaseDialog.Portal>
        {/* Hộp thoại lồng (mở từ hộp thoại khác) cũng phủ mờ phần ngoài; bấm nền là đóng. */}
        <BaseDialog.Backdrop forceRender className="ds-backdrop" />
        <FieldContext value={null}>
          <BaseDialog.Popup
            initialFocus={initialFocus}
            aria-label={title ? undefined : label}
            className={cx('ds-dialog', size !== 'md' && `ds-dialog--${size}`, centered && 'ds-dialog--center', className)}
          >
            {!title && dismissible && closable && (
              <BaseDialog.Close render={<IconButton label={m.ui_close_dialog()} size="sm" className="ds-dialog__close ds-dialog__close--floating" />}>
                <X aria-hidden />
              </BaseDialog.Close>
            )}
            {title && (
              <div className="ds-dialog__header">
                <div className="ds-dialog__heading">
                  {title && <BaseDialog.Title className="ds-dialog__title">{title}</BaseDialog.Title>}
                  {description && <BaseDialog.Description className="ds-dialog__description">{description}</BaseDialog.Description>}
                </div>
                {closable && (
                  <BaseDialog.Close
                    disabled={!dismissible}
                    render={<IconButton label={m.ui_close_dialog()} size="sm" className="ds-dialog__close" />}
                  >
                    <X aria-hidden />
                  </BaseDialog.Close>
                )}
              </div>
            )}
            {children !== undefined && children !== null && children !== false && (
              <div className={cx('ds-dialog__body', bodyClassName)}>{children}</div>
            )}
            {footer && (
              <div className="ds-dialog__footer">
                {footerStart && <div className="ds-dialog__footer-start">{footerStart}</div>}
                {footer}
              </div>
            )}
          </BaseDialog.Popup>
        </FieldContext>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
