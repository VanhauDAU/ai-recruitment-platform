import { useController, useFormContext } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { Field, Textarea } from '@/shared/ui/core'
import { applyReasonPreset } from './reason-presets'

/**
 * Ô lý do/bằng chứng trong ActionDialog có `form`: gợi ý nhanh do feature gọi truyền vào, ô nhập
 * sửa được có bộ đếm, và luật kiểm tra của nhật ký kiểm toán (bắt buộc, độ dài tối thiểu/tối đa).
 */
export default function ReasonField({
  description,
  label = m.common_reason_label(),
  maxLength = 500,
  minLength,
  name = 'reason',
  placeholder,
  presets = [],
  required = true,
  rows = 3,
}) {
  const { control, trigger } = useFormContext()
  const { field, fieldState } = useController({
    name,
    control,
    rules: {
      validate: (raw) => {
        const value = String(raw ?? '').trim()
        if (required && !value) return m.common_reason_required({ label: label.toLowerCase() })
        if (minLength && value && value.length < minLength) return m.common_reason_min({ count: minLength })
        if (value.length > maxLength) return m.common_reason_max({ count: maxLength })
        return true
      },
    },
  })
  const value = field.value ?? ''

  return (
    <Field label={label} required={required} description={description} error={fieldState.error?.message}>
      {presets.length > 0 && (
        <div className="reason-field__presets" role="group" aria-label={m.common_reason_presets()}>
          {presets.map((preset) => (
            <button
              key={preset}
              type="button"
              className="reason-field__preset"
              aria-pressed={value.includes(preset)}
              onClick={() => {
                field.onChange(applyReasonPreset(value, preset, presets))
                trigger(name)
              }}
            >
              {preset}
            </button>
          ))}
        </div>
      )}
      <Textarea
        ref={field.ref}
        name={field.name}
        value={value}
        onChange={field.onChange}
        onBlur={field.onBlur}
        autoComplete="off"
        maxLength={maxLength}
        placeholder={placeholder}
        rows={rows}
        showCount
      />
    </Field>
  )
}
