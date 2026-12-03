import { Switch as BaseSwitch } from '@base-ui/react/switch'
import { useFieldControlProps } from './field-context'
import './choice.css'

/** Công tắc bật/tắt có hiệu lực ngay. `checked` + `onChange(checked)`; nhãn đặt bằng Field. `size="sm"` nhỏ. */
export default function Switch({ checked, onChange, name, loading = false, size, className, invalid, disabled, id, ref, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  return (
    <BaseSwitch.Root
      ref={ref}
      id={field.id}
      checked={Boolean(checked)}
      onCheckedChange={(next) => onChange?.(next)}
      name={name}
      disabled={field.disabled || loading}
      aria-busy={loading || undefined}
      aria-describedby={field['aria-describedby']}
      className={['ds-switch', size === 'sm' && 'ds-switch--sm', className].filter(Boolean).join(' ')}
      {...props}
    >
      <BaseSwitch.Thumb className="ds-switch__thumb" />
    </BaseSwitch.Root>
  )
}
