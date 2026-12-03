import { useQuery } from '@tanstack/react-query'
import { CheckIcon } from 'lucide-react'
import { useState } from 'react'
import { CV_FONT_FAMILIES } from '@/entities/cv/cv'
import { adminCvKeys, adminCvColors } from '@/entities/cv/cv-template'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { toast } from '@/shared/lib/toast'
import { Field, Select, Slider } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const MAX_COLORS = 8
const FONT_OPTIONS = CV_FONT_FAMILIES.map((font) => ({ value: font, label: <span style={{ fontFamily: font }}>{font}</span> }))
const percent = (value) => `${Math.round(value * 100)}%`

function Swatch({ color, selected, onClick }) {
  return (
    <button
      type="button"
      title={color.name}
      aria-label={selected ? m.admin_cv_color_remove({ name: color.name }) : m.admin_cv_color_add({ name: color.name })}
      aria-pressed={selected}
      onClick={onClick}
      className={cx('flex size-8 items-center justify-center rounded-full border border-line-strong text-white transition', selected ? 'ring-2 ring-fg ring-offset-2' : 'hover:scale-110')}
      style={{ background: color.hex_code }}
    >
      {selected && <CheckIcon aria-hidden className="size-4 drop-shadow" />}
    </button>
  )
}

function DefaultColorPicker({ colors, defaultId, onChange }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{m.admin_cv_default_color()}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((color) => {
          const active = color.public_id === defaultId
          return (
            <button
              key={color.public_id}
              type="button"
              aria-pressed={active}
              onClick={() => !active && onChange(color.public_id)}
              className={cx('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition', active ? 'border-fg bg-fg text-surface' : 'border-line bg-surface text-fg-muted hover:border-line-strong')}
            >
              <span className="size-3 rounded-full border border-surface/40" style={{ background: color.hex_code }} />
              {color.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Màu ứng viên được chọn (bấm để thêm/bỏ), màu mặc định, font, cỡ chữ, giãn dòng.
// Màu lưu ngay vào mẫu; font/cỡ chữ lưu vào bản nháp. Nơi dùng đặt `key` theo phiên bản
// để font/cỡ chữ lấy lại giá trị của phiên bản mới.
export default function StyleCard({ template, version, onSaveColors, onSaveStyle }) {
  const library = useQuery({ queryKey: adminCvKeys.library('colors'), queryFn: () => adminCvColors.list() })
  const style = version?.default_style_json
  const [font, setFont] = useState(style?.font_family)
  const chosenIds = template.colors.map((color) => color.public_id)
  const defaultId = template.colors.find((color) => color.is_default)?.public_id || chosenIds[0]
  const palette = (library.data || []).filter((color) => color.is_active || chosenIds.includes(color.public_id))

  const toggle = (color) => {
    const chosen = chosenIds.includes(color.public_id)
    if (chosen && chosenIds.length === 1) return toast.info(m.admin_cv_color_min())
    if (!chosen && chosenIds.length >= MAX_COLORS) return toast.info(m.admin_cv_color_max({ count: MAX_COLORS }))
    const colorIds = chosen ? chosenIds.filter((id) => id !== color.public_id) : [...chosenIds, color.public_id]
    return onSaveColors({ colorIds, defaultId: colorIds.includes(defaultId) ? defaultId : colorIds[0] })
  }
  const changeFont = (fontFamily) => {
    setFont(fontFamily)
    onSaveStyle({ font_family: fontFamily })
  }

  return (
    <Panel title={m.admin_cv_style()} description={m.admin_cv_style_hint()}>
      <div className="grid gap-4">
        <div>
          <p className="mb-2 flex items-center justify-between text-sm font-medium">
            {m.admin_cv_palette()}
            <span className="text-xs font-normal text-fg-muted">{m.admin_cv_palette_count({ count: chosenIds.length, max: MAX_COLORS })}</span>
          </p>
          <div className="flex flex-wrap gap-2.5">
            {palette.map((color) => <Swatch key={color.public_id} color={color} selected={chosenIds.includes(color.public_id)} onClick={() => toggle(color)} />)}
          </div>
          {library.data && !palette.length && <p className="text-xs text-fg-muted">{m.admin_cv_palette_empty()}</p>}
        </div>
        {template.colors.length > 1 && (
          <DefaultColorPicker colors={template.colors} defaultId={defaultId} onChange={(id) => onSaveColors({ colorIds: chosenIds, defaultId: id })} />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={m.admin_cv_font()} className="sm:col-span-2">
            <Select disabled={!style} value={font} onChange={changeFont} options={FONT_OPTIONS} />
          </Field>
          <Field label={m.admin_cv_font_scale()}>
            <Slider min={0.85} max={1.15} step={0.05} disabled={!style} defaultValue={style?.font_scale ?? 1} formatValue={percent} onChangeComplete={(value) => onSaveStyle({ font_scale: value })} />
          </Field>
          <Field label={m.admin_cv_line_height()}>
            <Slider min={1.2} max={1.8} step={0.05} disabled={!style} defaultValue={style?.line_height ?? 1.4} formatValue={(value) => value.toFixed(2)} onChangeComplete={(value) => onSaveStyle({ line_height: value })} />
          </Field>
        </div>
      </div>
    </Panel>
  )
}
