import { Select as BaseSelect } from '@base-ui/react/select'
import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { currentSkin } from '@/shared/ui/theme/skin'
import { useFieldControlProps } from './field-context'
import './control.css'
import './overlay.css'

function labelOf(options, value) {
  for (const option of options) {
    if (option.options) {
      const found = labelOf(option.options, value)
      if (found !== undefined) return found
    } else if (option.value === value) return option.label
  }
  return undefined
}

function Option({ option }) {
  return (
    <BaseSelect.Item value={option.value} disabled={option.disabled} className="ds-option">
      {option.icon && <span className="ds-option__icon">{option.icon}</span>}
      <span className="ds-option__text">
        <BaseSelect.ItemText>{option.label}</BaseSelect.ItemText>
        {option.description && <span className="ds-option__description">{option.description}</span>}
      </span>
      <BaseSelect.ItemIndicator render={<Check aria-hidden className="ds-option__check" />} />
    </BaseSelect.Item>
  )
}

/**
 * Chọn một (hoặc nhiều với `multiple`) trong danh sách ngắn, không tìm kiếm — danh sách dài
 * hoặc cần gõ để lọc dùng `Combobox`. `options`: `[{ value, label, description?, icon?,
 * disabled? }]` hoặc nhóm `[{ label, options: [...] }]`. `onChange(value)` nhận giá trị.
 */
export default function Select({
  options = [],
  value,
  onChange,
  placeholder = m.ui_select_placeholder(),
  multiple = false,
  size = 'md',
  name,
  onBlur,
  className,
  renderValue,
  invalid,
  disabled,
  id,
  ref,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  // '' là giá trị hợp lệ khi có option tương ứng (vd. "Tất cả").
  const hasValue = multiple
    ? Array.isArray(value) && value.length > 0
    : value !== undefined && value !== null && (value !== '' || labelOf(options, '') !== undefined)
  const display = () => {
    if (!hasValue) return placeholder
    if (renderValue) return renderValue(value)
    return multiple ? value.map((item) => labelOf(options, item)).join(', ') : labelOf(options, value) ?? String(value)
  }

  return (
    <BaseSelect.Root
      value={hasValue ? value : multiple ? [] : null}
      onValueChange={(next) => onChange?.(next ?? (multiple ? [] : ''))}
      multiple={multiple}
      name={name}
      disabled={field.disabled}
      modal={false}
    >
      <BaseSelect.Trigger
        ref={ref}
        id={field.id}
        onBlur={onBlur}
        aria-required={field.required || undefined}
        aria-invalid={field['aria-invalid']}
        aria-describedby={field['aria-describedby']}
        aria-labelledby={field['aria-labelledby']}
        data-invalid={field.invalid || undefined}
        className={cx('ds-control ds-control--trigger', size !== 'md' && `ds-control--${size}`, className)}
        {...props}
      >
        <BaseSelect.Value className="ds-control__value" data-placeholder={hasValue ? undefined : ''}>
          {display}
        </BaseSelect.Value>
        {/* Cổng ứng viên giữ mũi tên xuống đơn như Select antd cũ. */}
        <BaseSelect.Icon render={currentSkin() === 'candidate' ? <ChevronDown aria-hidden className="ds-control__chevron" /> : <ChevronsUpDown aria-hidden className="ds-control__chevron" />} />
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner className="ds-positioner" sideOffset={4} alignItemWithTrigger={false}>
          <BaseSelect.Popup className="ds-popup ds-popup--list">
            <BaseSelect.List className="ds-list">
              {options.map((option) => (option.options ? (
                <BaseSelect.Group key={option.label}>
                  <BaseSelect.GroupLabel className="ds-group-label">{option.label}</BaseSelect.GroupLabel>
                  {option.options.map((child) => <Option key={String(child.value)} option={child} />)}
                </BaseSelect.Group>
              ) : <Option key={String(option.value)} option={option} />))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
