import { NumberField as BaseNumberField } from '@base-ui/react/number-field'
import { Minus, Plus } from 'lucide-react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { useFieldControlProps } from './field-context'
import './control.css'

/**
 * Ô số (thay InputNumber). `value` là number hoặc null; `onChange(number|null)`.
 * `stepper` hiện nút −/+; `suffix` như "năm", "VND". Định dạng theo ngôn ngữ giao diện.
 */
export default function NumberField({
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
  placeholder,
  suffix,
  stepper = false,
  size = 'md',
  className,
  name,
  onBlur,
  invalid,
  disabled,
  id,
  ref,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  return (
    <BaseNumberField.Root
      value={value === '' || value === undefined ? null : value}
      onValueChange={(next) => onChange?.(next ?? null)}
      min={min}
      max={max}
      step={step}
      format={format}
      locale={getIntlLocale()}
      disabled={field.disabled}
      name={name}
      id={field.id}
    >
      <BaseNumberField.Group
        className={cx('ds-control', size !== 'md' && `ds-control--${size}`, className)}
        data-invalid={field.invalid || undefined}
        data-disabled={field.disabled || undefined}
      >
        {stepper && (
          <BaseNumberField.Decrement className="ds-number__step" aria-label={m.ui_decrease()}>
            <Minus aria-hidden />
          </BaseNumberField.Decrement>
        )}
        <BaseNumberField.Input
          ref={ref}
          placeholder={placeholder}
          onBlur={onBlur}
          aria-required={field.required || undefined}
          aria-invalid={field['aria-invalid']}
          aria-describedby={field['aria-describedby']}
          className="ds-control__input ds-number__input"
          {...props}
        />
        {suffix && <span className="ds-control__affix">{suffix}</span>}
        {stepper && (
          <BaseNumberField.Increment className="ds-number__step" aria-label={m.ui_increase()}>
            <Plus aria-hidden />
          </BaseNumberField.Increment>
        )}
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  )
}
