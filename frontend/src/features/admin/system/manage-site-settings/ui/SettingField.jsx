import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { useObjectUrl } from '@/shared/hooks/use-object-urls'
import { ColorField, Combobox, FileDrop, Input, NumberField, Select, Switch, Textarea } from '@/shared/ui/core'
import SettingListEditor from './SettingListEditor'

const finite = (value) => (Number.isFinite(value) ? value : undefined)

function ImageInput({ value, onChange, onFileSelected, pendingFile, previewUrl, storedValue, label, disabled }) {
  const localPreviewUrl = useObjectUrl(pendingFile)
  const manualPreviewUrl = value !== storedValue && /^(https?:)?\//.test(value) ? value : null
  const activePreviewUrl = localPreviewUrl || manualPreviewUrl || previewUrl

  return (
    <div className="flex flex-wrap items-center gap-2">
      {activePreviewUrl && (
        <img src={activePreviewUrl} alt="" className="h-10 max-w-[120px] rounded-md border border-line bg-surface object-contain p-1" />
      )}
      <Input
        aria-label={label}
        value={value}
        placeholder={m.admin_settings_image_placeholder()}
        disabled={disabled}
        className="min-w-48 flex-1"
        onChange={(event) => {
          onFileSelected?.(null)
          onChange(event.target.value)
        }}
      />
      <FileDrop compact accept="image/*" title={m.admin_settings_image_choose()} disabled={disabled} onFiles={([file]) => onFileSelected?.(file)} />
    </div>
  )
}

function JsonInput({ value, onChange, label, disabled }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? null, null, 2))
  const [invalid, setInvalid] = useState(false)

  const handleBlur = () => {
    try {
      onChange(JSON.parse(text))
      setInvalid(false)
    } catch {
      setInvalid(true)
    }
  }

  return (
    <div>
      <Textarea aria-label={label} rows={4} value={text} invalid={invalid} disabled={disabled} className="font-mono" onChange={(event) => setText(event.target.value)} onBlur={handleBlur} />
      {invalid && <p className="mt-1 text-xs text-danger">{m.admin_settings_json_invalid()}</p>}
    </div>
  )
}

function JsonField({ setting, value, onChange, label, disabled }) {
  const item = setting.options?.schema?.item
  const tagProps = { multiple: true, creatable: true, options: [], 'aria-label': label, placeholder: m.admin_settings_tags_placeholder(), emptyText: m.admin_settings_tags_placeholder(), disabled }
  if (item === 'string') return <Combobox {...tagProps} value={Array.isArray(value) ? value : []} onChange={onChange} />
  if (item === 'integer') {
    const toNumbers = (items) => [...new Set(items.map(Number).filter(Number.isInteger))].sort((a, b) => a - b)
    return <Combobox {...tagProps} value={Array.isArray(value) ? value.map(String) : []} onChange={(items) => onChange(toNumbers(items))} />
  }
  if (item === 'object') return <SettingListEditor fields={setting.options.schema.fields || []} value={value} onChange={onChange} disabled={disabled} />
  return <JsonInput value={value} onChange={onChange} label={label} disabled={disabled} />
}

/** Control nhập liệu theo `value_type` + `options` của setting (schema-driven). */
export default function SettingField({ setting, value, onChange, pendingFile, onFileSelected, disabled = false, invalid = false }) {
  const options = setting.options || {}
  const label = setting.label
  const maxLength = Number.isInteger(options.max_length) ? options.max_length : undefined
  const common = { 'aria-label': label, disabled, invalid }
  switch (setting.value_type) {
    case 'boolean':
      return <Switch {...common} checked={Boolean(value)} onChange={onChange} />
    case 'number':
      return (
        <NumberField
          {...common}
          value={value}
          onChange={onChange}
          min={finite(options.min)}
          max={finite(options.max)}
          step={finite(options.step)}
          format={options.integer ? { maximumFractionDigits: 0 } : Number.isInteger(options.precision) ? { maximumFractionDigits: options.precision } : undefined}
          className="w-40"
        />
      )
    case 'select':
      return <Select {...common} value={value} onChange={onChange} options={options.choices || []} className="w-full sm:w-auto sm:min-w-52" />
    case 'multiselect':
      return <Select {...common} multiple value={Array.isArray(value) ? value : []} onChange={onChange} options={options.choices || []} />
    case 'color':
      return <ColorField {...common} value={value} onChange={onChange} className="w-40" />
    case 'image':
      return (
        <ImageInput
          value={value || ''}
          onChange={onChange}
          onFileSelected={onFileSelected}
          pendingFile={pendingFile}
          previewUrl={setting.display_value}
          storedValue={setting.value}
          label={label}
          disabled={disabled}
        />
      )
    case 'textarea':
      return <Textarea {...common} rows={3} maxLength={maxLength} showCount={Boolean(maxLength)} value={value ?? ''} onChange={(event) => onChange(event.target.value)} />
    case 'json':
      return <JsonField setting={setting} value={value} onChange={onChange} label={label} disabled={disabled} />
    default: // text, email, url
      return (
        <Input
          {...common}
          value={value ?? ''}
          maxLength={maxLength}
          suffix={maxLength ? <span className="text-xs text-fg-subtle tabular-nums">{m.ui_character_count({ count: String(value ?? '').length, max: maxLength })}</span> : null}
          onChange={(event) => onChange(event.target.value)}
        />
      )
  }
}
