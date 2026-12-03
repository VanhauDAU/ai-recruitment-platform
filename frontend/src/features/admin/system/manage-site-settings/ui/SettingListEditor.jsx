import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button, IconButton, Input } from '@/shared/ui/core'

const FIELD_LABELS = {
  value: m.admin_settings_field_value,
  label_vi: m.admin_settings_field_label_vi,
  label_en: m.admin_settings_field_label_en,
  name: m.admin_settings_field_name,
  name_vi: m.admin_settings_field_name_vi,
  name_en: m.admin_settings_field_name_en,
  logo_url: m.admin_settings_field_logo_url,
}

const fieldLabel = (field) => FIELD_LABELS[field]?.() || field

/** Danh sách object theo `options.schema.fields` (vd số liệu, logo đối tác) thay cho ô JSON thô. */
export default function SettingListEditor({ fields, value, onChange, disabled }) {
  const rows = Array.isArray(value) ? value : []
  const setCell = (index, field, text) => onChange(rows.map((row, i) => {
    if (i !== index) return row
    const next = { ...row, [field]: text }
    if (!text) delete next[field]
    return next
  }))
  const move = (index, offset) => {
    const next = [...rows]
    const [row] = next.splice(index, 1)
    next.splice(index + offset, 0, row)
    onChange(next)
  }

  return (
    <div className="grid gap-2">
      {rows.length === 0 && <p className="text-xs text-fg-subtle">{m.admin_settings_list_empty()}</p>}
      {rows.map((row, index) => (
        // eslint-disable-next-line react/no-array-index-key -- rows have no stable id; order is the identity
        <div key={index} className="flex items-start gap-1.5 rounded-lg border border-line p-2">
          <div className="grid min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-1.5">
            {fields.map((field) => (
              <Input
                key={field}
                size="sm"
                aria-label={`${fieldLabel(field)} ${index + 1}`}
                placeholder={fieldLabel(field)}
                value={row?.[field] || ''}
                disabled={disabled}
                onChange={(event) => setCell(index, field, event.target.value)}
              />
            ))}
          </div>
          <div className="flex flex-none">
            <IconButton size="sm" label={m.admin_settings_list_up({ index: index + 1 })} disabled={disabled || index === 0} onClick={() => move(index, -1)}>
              <ArrowUpIcon aria-hidden />
            </IconButton>
            <IconButton size="sm" label={m.admin_settings_list_down({ index: index + 1 })} disabled={disabled || index === rows.length - 1} onClick={() => move(index, 1)}>
              <ArrowDownIcon aria-hidden />
            </IconButton>
            <IconButton size="sm" danger label={m.admin_settings_list_remove({ index: index + 1 })} disabled={disabled} onClick={() => onChange(rows.filter((_, i) => i !== index))}>
              <Trash2Icon aria-hidden />
            </IconButton>
          </div>
        </div>
      ))}
      <Button size="sm" icon={<PlusIcon aria-hidden />} disabled={disabled} className="justify-self-start" onClick={() => onChange([...rows, {}])}>
        {m.admin_settings_list_add()}
      </Button>
    </div>
  )
}
