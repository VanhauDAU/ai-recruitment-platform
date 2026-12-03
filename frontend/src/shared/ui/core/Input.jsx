import { Eye, EyeOff, Search, X } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { currentSkin } from '@/shared/ui/theme/skin'
import { useFieldControlProps } from './field-context'
import './control.css'

/**
 * Ô nhập một dòng. `prefix`/`suffix` là nội dung cố định hai bên (icon, "VND"); `onClear`
 * hiện nút xóa khi có giá trị. Các prop còn lại đi thẳng vào thẻ `<input>`.
 */
export default function Input({
  size = 'md',
  prefix,
  suffix,
  onClear,
  className,
  inputClassName,
  invalid,
  disabled,
  id,
  ref,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const hasValue = props.value !== undefined && props.value !== null && props.value !== ''
  return (
    <div
      className={cx('ds-control', size !== 'md' && `ds-control--${size}`, className)}
      data-invalid={field.invalid || undefined}
      data-disabled={field.disabled || undefined}
    >
      {prefix && <span className="ds-control__affix">{prefix}</span>}
      <input
        ref={ref}
        {...props}
        id={field.id}
        disabled={field.disabled}
        aria-required={field.required || undefined}
        aria-invalid={field['aria-invalid']}
        aria-describedby={field['aria-describedby']}
        className={cx('ds-control__input', inputClassName)}
      />
      {onClear && hasValue && !field.disabled && (
        <button type="button" className="ds-control__clear" aria-label={m.ui_clear()} onClick={onClear}>
          <X aria-hidden />
        </button>
      )}
      {suffix && <span className="ds-control__affix">{suffix}</span>}
    </div>
  )
}

/** Ô tìm kiếm: icon kính lúp, nút xóa; `onChange(value)` nhận chuỗi. */
export function SearchInput({ value, onChange, placeholder = m.ui_search(), ...props }) {
  return (
    <Input
      type="search"
      inputMode="search"
      enterKeyHint="search"
      autoComplete="off"
      prefix={<Search aria-hidden />}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onClear={() => onChange('')}
      {...props}
    />
  )
}

/** Ô mật khẩu có nút hiện/ẩn; `visible` + `onVisibleChange` khi nơi dùng cần biết trạng thái. */
export function PasswordInput({ visible: visibleProp, onVisibleChange, ...props }) {
  const [visibleState, setVisibleState] = useState(false)
  const visible = visibleProp ?? visibleState
  const setVisible = (next) => {
    setVisibleState(next)
    onVisibleChange?.(next)
  }
  // Cổng ứng viên giữ cách antd: icon chỉ trạng thái (mắt gạch khi đang ẩn); nơi khác icon chỉ hành động.
  const Icon = currentSkin() === 'candidate' ? (visible ? Eye : EyeOff) : (visible ? EyeOff : Eye)
  return (
    <Input
      {...props}
      type={visible ? 'text' : 'password'}
      suffix={(
        <button
          type="button"
          className="ds-control__clear"
          aria-label={visible ? m.ui_hide_password() : m.ui_show_password()}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Icon aria-hidden />
        </button>
      )}
    />
  )
}

/** Ô nhiều dòng; `maxLength` + `showCount` hiện bộ đếm ký tự. */
export function Textarea({ rows = 4, showCount = false, className, invalid, disabled, id, ref, ...props }) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const length = String(props.value ?? '').length
  const textarea = (
    <textarea
      ref={ref}
      rows={rows}
      {...props}
      id={field.id}
      disabled={field.disabled}
      aria-required={field.required || undefined}
      aria-invalid={field['aria-invalid']}
      aria-describedby={field['aria-describedby']}
      className={cx('ds-control ds-control--textarea', !showCount && className)}
    />
  )
  if (!showCount || !props.maxLength) return textarea
  return (
    <div className={cx('ds-textarea', className)}>
      {textarea}
      <span className="ds-textarea__count" aria-live="polite">
        {m.ui_character_count({ count: length, max: props.maxLength })}
      </span>
    </div>
  )
}
