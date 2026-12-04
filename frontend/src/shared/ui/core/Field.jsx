import { useId } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { FieldContext } from './field-context'
import './field.css'

export default function Field({
  label,
  description,
  error,
  required = false,
  optional = false,
  disabled = false,
  group = false,
  inline = false,
  id: idProp,
  className,
  children,
}) {
  const autoId = useId()
  const id = idProp || `field-${autoId}`
  const labelId = `${id}-label`
  const descriptionId = description ? `${id}-description` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, descriptionId].filter(Boolean).join(' ') || undefined
  const context = { id, labelId, describedBy, invalid: Boolean(error), required, disabled, labelFor: group ? 'group' : 'control' }
  const LabelTag = group ? 'span' : 'label'

  return (
    <FieldContext value={context}>
      <div className={cx('ds-field', inline && 'ds-field--inline', className)} role={group ? 'group' : undefined} aria-labelledby={group && label ? labelId : undefined}>
        {label && (
          <LabelTag
            id={labelId}
            htmlFor={group ? undefined : id}
            className="ds-field__label"
            data-required={required || undefined}
            data-optional={optional ? m.ui_optional() : undefined}
          >
            {label}
          </LabelTag>
        )}
        {children}
        {description && !error && <p id={descriptionId} className="ds-field__description">{description}</p>}
        {error && <p id={errorId} role="alert" className="ds-field__error">{error}</p>}
      </div>
    </FieldContext>
  )
}
