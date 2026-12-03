import { Slider as BaseSlider } from '@base-ui/react/slider'
import { useFieldControlProps } from './field-context'
import './slider.css'

/**
 * Thanh trượt chọn một số. `onChange` gọi liên tục khi kéo, `onChangeComplete` khi thả (lưu
 * server). `formatValue` hiện bong bóng giá trị trên núm khi kéo/rê; `dots` đánh dấu từng bước.
 * Không truyền `value` thì tự giữ trạng thái từ `defaultValue`.
 */
export default function Slider({
  value,
  defaultValue,
  onChange,
  onChangeComplete,
  min = 0,
  max = 100,
  step = 1,
  dots = false,
  formatValue,
  disabled,
  invalid,
  id,
  className,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const steps = dots ? Math.round((max - min) / step) : 0
  const current = value ?? defaultValue ?? min
  return (
    <BaseSlider.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onChange?.(next)}
      onValueCommitted={(next) => onChangeComplete?.(next)}
      min={min}
      max={max}
      step={step}
      disabled={field.disabled}
      className={className ? `ds-slider ${className}` : 'ds-slider'}
    >
      <BaseSlider.Control className="ds-slider__control">
        <BaseSlider.Track className="ds-slider__track">
          <BaseSlider.Indicator className="ds-slider__indicator" />
          {steps > 0 && steps <= 50 && Array.from({ length: steps + 1 }, (_, index) => (
            <span
              key={index}
              aria-hidden
              className={min + index * step <= current ? 'ds-slider__dot ds-slider__dot--active' : 'ds-slider__dot'}
              style={{ left: `${(index / steps) * 100}%` }}
            />
          ))}
          <BaseSlider.Thumb
            id={field.id}
            aria-label={props['aria-label']}
            aria-labelledby={field['aria-labelledby']}
            aria-describedby={field['aria-describedby']}
            className="ds-slider__thumb"
            render={(thumbProps, state) => (
              <div {...thumbProps}>
                {thumbProps.children}
                {formatValue && <span className="ds-slider__bubble">{formatValue(state.values?.[0] ?? value ?? defaultValue)}</span>}
              </div>
            )}
          />
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  )
}
