import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { Check, ChevronDown, ChevronsUpDown, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { matchesQuery } from '@/shared/lib/text'
import { currentSkin } from '@/shared/ui/theme/skin'
import { useFieldControlProps } from './field-context'
import Spinner from './Spinner'
import './control.css'
import './overlay.css'

const CREATE = Symbol('create')

/**
 * Chọn có ô gõ để lọc (thay Select `showSearch`, `mode="multiple|tags"`, AutoComplete).
 * - `options`: `[{ value, label, description?, disabled? }]`; lọc không dấu theo `label` và `description`.
 * - `multiple`: chọn nhiều, hiện chip; `creatable`: thêm giá trị gõ tay (tag).
 * - Tìm từ server: truyền `onSearch(query)` và `loading`; khi đó không lọc tại chỗ.
 * `value` là giá trị (hoặc mảng giá trị) nguyên thủy; `onChange` nhận cùng dạng.
 */
export default function Combobox({
  options = [],
  value,
  onChange,
  multiple = false,
  creatable = false,
  onSearch,
  loading = false,
  placeholder = m.ui_select_placeholder(),
  emptyText = m.ui_no_results(),
  size = 'md',
  name,
  onBlur,
  className,
  popupClassName,
  invalid,
  disabled,
  id,
  ref,
  ...props
}) {
  const field = useFieldControlProps({ id, invalid, disabled, ...props })
  const [query, setQuery] = useState('')
  // Nhãn của giá trị đã chọn: danh sách từ server đổi theo từ khóa nên nhớ option lúc chọn.
  const [picked, setPicked] = useState(() => new Map())
  const toOption = (item) => options.find((option) => option.value === item) ?? picked.get(item) ?? { value: item, label: String(item) }
  const remember = (list) => setPicked((current) => {
    const next = new Map(current)
    list.forEach((option) => next.set(option.value, option))
    return next
  })

  const selected = multiple
    ? (Array.isArray(value) ? value : []).map(toOption)
    : value === undefined || value === null || value === '' ? null : toOption(value)

  // Chọn một: ô nhập hiện nhãn của giá trị đã chọn; chữ đó không phải từ khóa nên mở ra vẫn thấy đủ danh sách.
  const selectedLabel = !multiple && selected ? String(selected.label) : null
  const searchText = query === selectedLabel ? '' : query

  const items = useMemo(() => {
    const trimmed = searchText.trim()
    const list = onSearch ? options : options.filter((option) => !trimmed || matchesQuery(`${option.label} ${option.description || ''}`, trimmed))
    const exists = options.some((option) => String(option.label).toLowerCase() === trimmed.toLowerCase())
    return creatable && trimmed && !exists ? [...list, { value: trimmed, label: trimmed, [CREATE]: true }] : list
  }, [creatable, onSearch, options, searchText])

  function handleValueChange(next) {
    if (multiple) {
      const list = next || []
      remember(list)
      onChange?.(list.map((option) => option.value))
      setQuery('')
    } else {
      if (next) remember([next])
      onChange?.(next ? next.value : '')
    }
  }

  function handleInputChange(next) {
    setQuery(next)
    onSearch?.(next === selectedLabel ? '' : next)
  }

  const input = (
    <BaseCombobox.Input
      ref={ref}
      id={field.id}
      onBlur={onBlur}
      placeholder={multiple && selected.length ? undefined : placeholder}
      aria-required={field.required || undefined}
      aria-invalid={field['aria-invalid']}
      aria-describedby={field['aria-describedby']}
      aria-labelledby={field['aria-labelledby']}
      className="ds-control__input"
      {...props}
    />
  )

  return (
    <BaseCombobox.Root
      items={items}
      filteredItems={items}
      filter={null}
      value={selected}
      onValueChange={handleValueChange}
      inputValue={multiple ? query : undefined}
      onInputValueChange={handleInputChange}
      itemToStringLabel={(option) => option?.label ?? ''}
      itemToStringValue={(option) => String(option?.value ?? '')}
      isItemEqualToValue={(a, b) => a?.value === b?.value}
      multiple={multiple}
      name={name}
      disabled={field.disabled}
      autoHighlight
    >
      <BaseCombobox.InputGroup
        className={cx('ds-control', multiple && 'ds-control--chips', size !== 'md' && `ds-control--${size}`, className)}
        data-invalid={field.invalid || undefined}
        data-disabled={field.disabled || undefined}
      >
        {multiple ? (
          <BaseCombobox.Chips className="ds-chips">
            <BaseCombobox.Value>
              {(chips) => chips.map((option) => (
                <BaseCombobox.Chip key={String(option.value)} className="ds-chip">
                  {option.label}
                  <BaseCombobox.ChipRemove className="ds-chip__remove" aria-label={m.ui_remove_item({ label: option.label })}>
                    <X aria-hidden />
                  </BaseCombobox.ChipRemove>
                </BaseCombobox.Chip>
              ))}
            </BaseCombobox.Value>
            {input}
          </BaseCombobox.Chips>
        ) : input}
        {loading && <Spinner size={14} />}
        {!multiple && selected && !field.disabled && (
          <BaseCombobox.Clear className="ds-control__clear" aria-label={m.ui_clear()}>
            <X aria-hidden />
          </BaseCombobox.Clear>
        )}
        <BaseCombobox.Trigger className="ds-control__clear" aria-label={placeholder}>
          {currentSkin() === 'candidate' ? <ChevronDown aria-hidden /> : <ChevronsUpDown aria-hidden />}
        </BaseCombobox.Trigger>
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner className="ds-positioner" sideOffset={4}>
          <BaseCombobox.Popup className={cx('ds-popup ds-popup--list', popupClassName)}>
            {loading && !items.length
              ? <div className="ds-popup__status">{m.ui_loading()}</div>
              : <BaseCombobox.Empty className="ds-popup__empty">{emptyText}</BaseCombobox.Empty>}
            <BaseCombobox.List className="ds-list">
              {(option) => (
                <BaseCombobox.Item key={String(option.value)} value={option} disabled={option.disabled} className="ds-option">
                  <span className="ds-option__text">
                    {option[CREATE] ? m.ui_add_option({ value: option.label }) : option.label}
                    {option.description && <span className="ds-option__description">{option.description}</span>}
                  </span>
                  <BaseCombobox.ItemIndicator render={<Check aria-hidden className="ds-option__check" />} />
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}
