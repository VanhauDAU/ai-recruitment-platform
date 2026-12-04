import { useId } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { Button, Dialog } from '@/shared/ui/core'
import './action-dialog.css'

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
