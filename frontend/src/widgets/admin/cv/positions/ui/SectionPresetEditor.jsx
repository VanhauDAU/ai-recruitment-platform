import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react'
import { useState } from 'react'
import { SECTION_REGISTRY, getSectionDisplayName } from '@/entities/cv/cv'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Badge, Button, Checkbox, Combobox, Field, IconButton } from '@/shared/ui/core'
import { DEFAULT_SECTION_KEYS } from '../model/catalog'

const MAX_KEYWORDS = 30
const nameOf = (key) => getSectionDisplayName(key, 'vi-VN')
// Mục do vị trí quyết định (tên, liên hệ, ảnh luôn có; thông tin riêng tự thêm).
const CONFIGURABLE = Object.values(SECTION_REGISTRY)
  .filter((definition) => !definition.personalInfoBacked && !definition.positionBacked && definition.key !== 'custom')
  .map((definition) => definition.key)

// Chưa chỉnh thì hiện đúng bộ mặc định đang áp dụng, để admin thấy trạng thái thật.
function initialRows(preset) {
  const chosen = preset.length ? preset.filter((entry) => entry.enabled !== false).map((entry) => entry.section_key) : DEFAULT_SECTION_KEYS
  const ticked = chosen.filter((key) => CONFIGURABLE.includes(key))
  return [...ticked.map((key) => ({ key, enabled: true })), ...CONFIGURABLE.filter((key) => !ticked.includes(key)).map((key) => ({ key, enabled: false }))]
}

// Mục nào xuất hiện trong CV dựng sẵn và theo thứ tự nào; kỹ năng thường gặp.
export default function SectionPresetEditor({ profile, saving, onSave }) {
  const customized = (profile.section_preset || []).length > 0
  const [rows, setRows] = useState(() => initialRows(profile.section_preset || []))
  const [keywords, setKeywords] = useState(profile.keywords || [])
  const move = (index, offset) => {
    const next = [...rows]
    const [row] = next.splice(index, 1)
    next.splice(index + offset, 0, row)
    setRows(next)
  }
  const toggle = (key, enabled) => setRows(rows.map((item) => (item.key === key ? { ...item, enabled } : item)))
  const chosen = rows.filter((row) => row.enabled)

  return (
    <div className="grid gap-4">
      <div>
        <p className="mb-2 flex flex-wrap items-center gap-2 text-sm font-medium">
          {m.admin_cv_preset_sections()}
          <Badge tone={customized ? 'info' : 'neutral'}>{customized ? m.admin_cv_preset_custom() : m.admin_cv_preset_default()}</Badge>
        </p>
        <ol className="grid gap-1">
          {rows.map((row, index) => {
            const name = nameOf(row.key)
            return (
              <li key={row.key} className={cx('flex items-center gap-2 rounded-lg border px-3 py-1.5', row.enabled ? 'border-success/40 bg-success-soft/40' : 'border-line')}>
                <Checkbox checked={row.enabled} onChange={(enabled) => toggle(row.key, enabled)}>{name}</Checkbox>
                {row.enabled && <span className="text-xs text-fg-subtle">{m.admin_cv_preset_order({ index: chosen.indexOf(row) + 1 })}</span>}
                <span className="ml-auto flex gap-1">
                  <IconButton size="sm" label={m.admin_cv_move_up_named({ name })} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUpIcon aria-hidden /></IconButton>
                  <IconButton size="sm" label={m.admin_cv_move_down_named({ name })} disabled={index === rows.length - 1} onClick={() => move(index, 1)}><ArrowDownIcon aria-hidden /></IconButton>
                </span>
              </li>
            )
          })}
        </ol>
        <p className="mt-2 text-xs text-fg-muted">{m.admin_cv_preset_hint()}</p>
      </div>
      <Field label={m.admin_cv_keywords()} description={m.admin_cv_keywords_hint()}>
        <Combobox
          multiple
          creatable
          value={keywords}
          options={keywords.map((keyword) => ({ value: keyword, label: keyword }))}
          onChange={(next) => setKeywords(next.slice(0, MAX_KEYWORDS))}
          placeholder={m.admin_cv_keywords_placeholder()}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          loading={saving}
          disabled={!chosen.length}
          onClick={() => onSave({ section_preset: chosen.map((row) => ({ section_key: row.key, enabled: true })), keywords })}
        >
          {m.admin_cv_save()}
        </Button>
        {customized && <Button disabled={saving} onClick={() => onSave({ section_preset: [], keywords })}>{m.admin_cv_preset_reset()}</Button>}
      </div>
    </div>
  )
}
