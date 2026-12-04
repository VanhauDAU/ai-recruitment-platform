import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { IconButton } from './Button'
import { FieldContext } from './field-context'
import './button.css'
import './dialog.css'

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
