import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete'
import { cx } from '@/shared/lib/cx'
import { useFieldControlProps } from './field-context'
import Spinner from './Spinner'
import './control.css'
import './overlay.css'

/**
 * Ô gõ tự do kèm gợi ý (thay AutoComplete antd): giá trị là chữ người dùng gõ, gợi ý chỉ giúp
 * điền nhanh. `suggestions`: chuỗi hoặc `{ value, label, ... }` (label có thể là JSX), nơi dùng
 * tự lọc/tải (server). `onSelect(value, item)` khi chọn một gợi ý; Enter vẫn chạy `onKeyDown`
 * của nơi dùng. `emptyText` khi không có gợi ý; `footer` dưới danh sách (vd. ghi công dữ liệu).
 */
export default function Autocomplete({
  value,
  onChange,
  suggestions = [],
  onSelect,
  emptyText,
  footer,
  loading = false,
  placeholder,
  prefix,
  size = 'md',
  className,
  onFocus,
  onBlur,
  onKeyDown,
  invalid,
  disabled,
  id,
  ref,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const items = suggestions.map((item) => (typeof item === 'string' ? { value: item, label: item } : item))
  return (
    <BaseAutocomplete.Root
      items={items}
      mode="none"
      itemToStringValue={(item) => item.value}
      value={value ?? ''}
      onValueChange={(next, details) => {
        onChange?.(next)
        if (details?.reason === 'item-press') onSelect?.(next, items.find((item) => item.value === next))
      }}
      disabled={field.disabled}
    >
      <BaseAutocomplete.InputGroup
        className={cx('ds-control', size !== 'md' && `ds-control--${size}`, className)}
        data-invalid={field.invalid || undefined}
        data-disabled={field.disabled || undefined}
      >
        {prefix && <span className="ds-control__affix">{prefix}</span>}
        <BaseAutocomplete.Input
          ref={ref}
          id={field.id}
          placeholder={placeholder}
          aria-invalid={field['aria-invalid']}
          aria-describedby={field['aria-describedby']}
          aria-label={props['aria-label']}
          className="ds-control__input"
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
        />
        {loading && <Spinner size={14} />}
      </BaseAutocomplete.InputGroup>
      <BaseAutocomplete.Portal>
        <BaseAutocomplete.Positioner className="ds-positioner" sideOffset={4}>
          <BaseAutocomplete.Popup className="ds-popup ds-popup--list">
            {emptyText && <BaseAutocomplete.Empty className="ds-popup__empty">{emptyText}</BaseAutocomplete.Empty>}
            <BaseAutocomplete.List className="ds-list">
              {(item) => (
                <BaseAutocomplete.Item key={item.value} value={item} disabled={item.disabled} className="ds-option">
                  <span className="ds-option__text">{item.label}</span>
                </BaseAutocomplete.Item>
              )}
            </BaseAutocomplete.List>
            {footer}
          </BaseAutocomplete.Popup>
        </BaseAutocomplete.Positioner>
      </BaseAutocomplete.Portal>
    </BaseAutocomplete.Root>
  )
}
