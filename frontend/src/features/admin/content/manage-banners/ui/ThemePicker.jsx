import { CheckIcon } from 'lucide-react'
import { BANNER_THEME_KEYS, bannerBackgroundStyle, bannerTheme } from '@/entities/content/banner'
import { cx } from '@/shared/lib/cx'

/** Chọn tông màu bằng ô gradient thật; đặt trong FormField `group` để nhóm có tên. */
export default function ThemePicker({ value, onChange }) {
  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {BANNER_THEME_KEYS.map((key) => {
        const selected = (value || 'green') === key
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange?.(key)}
            className={cx(
              'flex items-center gap-2 rounded-lg border p-1.5 text-left text-sm transition-colors',
              selected ? 'border-brand ring-2 ring-brand/15' : 'border-line hover:border-line-strong',
            )}
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md text-white" style={bannerBackgroundStyle(key)}>
              {selected && <CheckIcon aria-hidden className="size-4" />}
            </span>
            <span className="truncate">{bannerTheme(key).label()}</span>
          </button>
        )
      })}
    </div>
  )
}
