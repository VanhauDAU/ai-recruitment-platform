import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { IconButton } from './Button'
import { FieldContext } from './field-context'
import './button.css'
import './dialog.css'

/**
 * Panel trượt (thay Drawer). `side`: `right` (mặc định) xem/sửa chi tiết mà không rời danh
 * sách; `left` cho menu điều hướng trên màn hẹp; `bottom` là tấm đáy cao theo nội dung (tối đa
 * 85dvh) có thanh kéo. `size` (chỉ trái/phải): sm 480, md 640, lg 880, `content` phủ vùng nội
 * dung của AppShell. `header` thay phần tiêu đề mặc định; `actions` nằm cạnh nút đóng; `flush`
 * bỏ padding thân; `bodyClassName` cho thân. Không tiêu đề thì truyền `label` làm tên truy cập.
 * `closable={false}` bỏ nút đóng. `closePlacement="start"` đặt nút đóng trước tiêu đề (dáng Drawer cũ ở cổng
 * ứng viên).
 */
export default function Sheet({
  open,
  onClose,
  title,
  label,
  description,
  header,
  actions,
  footer,
  side = 'right',
  closePlacement = 'end',
  closable = true,
  size = 'sm',
  flush = false,
  dismissible = true,
  modal = true,
  initialFocus,
  className,
  bodyClassName,
  children,
}) {
  return (
    <BaseDialog.Root
      open={open}
      modal={modal}
      onOpenChange={(next, details) => {
        if (next) return
        if (!dismissible && details?.reason !== 'close-press') return
        onClose?.()
      }}
    >
      <BaseDialog.Portal>
        {modal && <BaseDialog.Backdrop className={cx('ds-backdrop', size === 'content' && 'ds-backdrop--strong')} />}
        <FieldContext value={null}>
          <BaseDialog.Popup
            initialFocus={initialFocus}
            aria-label={title || header ? undefined : label}
            className={cx('ds-sheet', side !== 'right' && `ds-sheet--${side}`, closePlacement === 'start' && 'ds-sheet--close-start', side !== 'bottom' && size !== 'sm' && `ds-sheet--${size}`, className)}
          >
            {(title || header || actions || closable || (side === 'bottom' && closePlacement !== 'start')) && (
              <div className="ds-sheet__header">
                {side === 'bottom' && <span aria-hidden className="ds-sheet__grabber" />}
                <div className="ds-dialog__heading">
                  {header ?? (
                    <>
                      {title && <BaseDialog.Title className="ds-dialog__title">{title}</BaseDialog.Title>}
                      {description && <BaseDialog.Description className="ds-dialog__description">{description}</BaseDialog.Description>}
                    </>
                  )}
                </div>
                {actions}
                {closable && (
                  <BaseDialog.Close disabled={!dismissible} render={<IconButton label={m.ui_close_dialog()} size="sm" className="ds-sheet__close" />}>
                    <X aria-hidden />
                  </BaseDialog.Close>
                )}
              </div>
            )}
            <div className={cx('ds-sheet__body', flush && 'ds-sheet__body--flush', bodyClassName)}>{children}</div>
            {footer && <div className="ds-sheet__footer">{footer}</div>}
          </BaseDialog.Popup>
        </FieldContext>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}

/** Tiêu đề dùng trong `header` tùy biến, để Sheet vẫn có tên truy cập. */
export const SheetTitle = BaseDialog.Title
