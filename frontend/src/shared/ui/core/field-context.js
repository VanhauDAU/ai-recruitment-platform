import { createContext, use } from 'react'

/** Field gắn id/aria cho control con mà không cần truyền tay. */
export const FieldContext = createContext(null)

/** Props id/aria mà control nhận từ Field bao ngoài (props của chính control thắng). */
export function useFieldControlProps({ id, invalid, disabled, ...rest } = {}) {
  const field = use(FieldContext)
  const isInvalid = invalid ?? field?.invalid ?? false
  return {
    id: id ?? field?.id,
    invalid: isInvalid,
    disabled: disabled ?? field?.disabled ?? false,
    'aria-describedby': rest['aria-describedby'] ?? field?.describedBy,
    'aria-invalid': isInvalid || undefined,
    'aria-labelledby': rest['aria-labelledby'] ?? (field?.labelFor === 'group' ? field.labelId : undefined),
    required: rest.required ?? field?.required,
  }
}
