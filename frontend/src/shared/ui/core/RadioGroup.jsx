import { Radio } from '@base-ui/react/radio'
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group'
import { cx } from '@/shared/lib/cx'
import { useFieldControlProps } from './field-context'
import './choice.css'

/**
 * Chọn một trong vài lựa chọn hiện sẵn. `variant="card"` cho lựa chọn có mô tả dài (thẻ
 * bấm được; `option.media` là ảnh minh họa đầu thẻ); lựa chọn ngắn nằm ngang dùng
 * `Segmented`. `value` giữ kiểu gốc của option.
 */
export default function RadioGroup({ options = [], value, onChange, variant = 'default', direction = 'column', name, className, disabled, ref, ...props }) {
  const field = useFieldControlProps({ disabled, ...props })
  const byKey = new Map(options.map((option) => [String(option.value), option.value]))
  return (
    <BaseRadioGroup
      ref={ref}
      value={value === undefined || value === null ? '' : String(value)}
      onValueChange={(next) => onChange?.(byKey.get(next) ?? next)}
      name={name}
      disabled={field.disabled}
      aria-label={props['aria-label']}
      aria-labelledby={field['aria-labelledby']}
      aria-describedby={field['aria-describedby']}
      aria-invalid={field['aria-invalid']}
      className={cx('ds-choice-group', variant === 'card' ? 'ds-choice-group--cards' : direction === 'row' && 'ds-choice-group--row', className)}
    >
      {options.map((option) => (
        <label
          key={String(option.value)}
          className={variant === 'card' ? cx('ds-choice-card', option.media && 'ds-choice-card--media') : 'ds-check-label'}
          data-disabled={option.disabled || field.disabled || undefined}
        >
          {variant === 'card' && option.media && <span aria-hidden className="ds-choice-card__media">{option.media}</span>}
          <Radio.Root value={String(option.value)} disabled={option.disabled} className="ds-radio">
            <Radio.Indicator className="ds-radio__dot" />
          </Radio.Root>
          <span className="ds-check-label__text">
            {option.label}
            {option.description && <span className="ds-check-label__description">{option.description}</span>}
          </span>
        </label>
      ))}
    </BaseRadioGroup>
  )
}
