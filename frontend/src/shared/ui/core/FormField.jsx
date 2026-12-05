import { cloneElement, isValidElement } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import Field from './Field'

/** ``renderError(message)`` dựng lỗi thành nội dung riêng (vd kèm nút sửa nhanh). */
export default function FormField({ name, rules, valueProp = 'value', defaultValue, shouldUnregister, renderError, children, ...fieldProps }) {
  const { control } = useFormContext()
  const { field, fieldState } = useController({ name, control, rules, defaultValue, shouldUnregister })
  const required = fieldProps.required ?? Boolean(rules?.required)
  const controlProps = {
    name: field.name,
    [valueProp]: valueProp === 'checked' ? Boolean(field.value) : field.value ?? '',
    onChange: field.onChange,
    onBlur: field.onBlur,
    ref: field.ref,
  }
  const rendered = typeof children === 'function'
    ? children({ ...controlProps, value: field.value, fieldState })
    : isValidElement(children) ? cloneElement(children, controlProps) : children

  return (
    <Field {...fieldProps} required={required} error={fieldState.error && (renderError ? renderError(fieldState.error.message) : fieldState.error.message)}>
      {rendered}
    </Field>
  )
}
