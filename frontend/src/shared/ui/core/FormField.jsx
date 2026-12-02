import { cloneElement, isValidElement } from 'react'
import { useController, useFormContext } from 'react-hook-form'
import Field from './Field'

/**
 * Field nối với react-hook-form (trong `FormProvider`). Control con nhận `value`, `onChange`,
 * `onBlur`, `name`, `ref`; control dạng bật/tắt (Checkbox, Switch) dùng `valueProp="checked"`.
 * `children` có thể là hàm `(field) => …` khi cần ghép giá trị tay.
 * `rules` theo react-hook-form: `{ required: 'Thông báo', validate: (v, values) => … }`.
 */
export default function FormField({ name, rules, valueProp = 'value', defaultValue, shouldUnregister, children, ...fieldProps }) {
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
    <Field {...fieldProps} required={required} error={fieldState.error?.message}>
      {rendered}
    </Field>
  )
}
