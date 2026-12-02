import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox'
import { CheckboxGroup as BaseCheckboxGroup } from '@base-ui/react/checkbox-group'
import { Check, Minus } from 'lucide-react'
import { cx } from '@/shared/lib/cx'
import { FieldContext, useFieldControlProps } from './field-context'
import './choice.css'

/**
 * Ô tích kèm nhãn. `checked` + `onChange(checked)`; `children` là nhãn, `description` dòng
 * phụ. Không có nhãn thì truyền `aria-label`.
 */
export default function Checkbox({ checked, onChange, indeterminate = false, description, value, name, className, children, invalid, disabled, id, ref, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const box = (
    <BaseCheckbox.Root
      ref={ref}
      id={field.id}
      checked={checked}
      onCheckedChange={(next) => onChange?.(next)}
      indeterminate={indeterminate}
      value={value === undefined ? undefined : String(value)}
      name={name}
      disabled={field.disabled}
      aria-invalid={field['aria-invalid']}
      className="ds-checkbox"
      {...props}
    >
      <BaseCheckbox.Indicator keepMounted={false}>
        {indeterminate ? <Minus aria-hidden /> : <Check aria-hidden />}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  )
  if (!children) return box
  return (
    <label className={cx('ds-check-label', className)} data-disabled={field.disabled || undefined}>
      {box}
      <span className="ds-check-label__text">
        {children}
        {description && <span className="ds-check-label__description">{description}</span>}
      </span>
    </label>
  )
}

/**
 * Nhóm ô tích. `options`: `[{ value, label, description?, disabled? }]`; `value` là mảng
 * giá trị (giữ kiểu gốc, kể cả số), `onChange(values)`.
 */
export function CheckboxGroup({ options = [], value = [], onChange, direction = 'column', className, disabled, ...props }) {
  const field = useFieldControlProps({ disabled, ...props })
  const byKey = new Map(options.map((option) => [String(option.value), option.value]))
  return (
    <BaseCheckboxGroup
      value={(value || []).map(String)}
      onValueChange={(next) => onChange?.(next.map((key) => byKey.get(key) ?? key))}
      disabled={field.disabled}
      aria-labelledby={field['aria-labelledby']}
      aria-describedby={field['aria-describedby']}
      className={cx('ds-choice-group', direction === 'row' && 'ds-choice-group--row', className)}
    >
      {/* Từng ô tích có nhãn riêng: không nhận id/nhãn của Field bao ngoài nhóm. */}
      <FieldContext value={null}>
        {options.map((option) => (
          <Checkbox key={String(option.value)} value={option.value} disabled={option.disabled} description={option.description}>
            {option.label}
          </Checkbox>
        ))}
      </FieldContext>
    </BaseCheckboxGroup>
  )
}
