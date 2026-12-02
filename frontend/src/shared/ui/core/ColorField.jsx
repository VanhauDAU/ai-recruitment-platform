import { m } from '@/shared/config/i18n'
import Input from './Input'

const HEX = /^#[0-9a-f]{6}$/i

/** Chọn màu: ô màu gốc + mã hex gõ tay. `value`/`onChange` dạng "#rrggbb". */
export default function ColorField({ value, onChange, ...props }) {
  const color = HEX.test(value || '') ? value : '#000000'
  return (
    <Input
      {...props}
      value={value ?? ''}
      maxLength={7}
      aria-label={props['aria-label'] ?? m.ui_color_hex()}
      onChange={(event) => onChange?.(event.target.value)}
      prefix={(
        <input
          type="color"
          value={color}
          aria-label={m.ui_color_hex()}
          className="ds-color-swatch"
          onChange={(event) => onChange?.(event.target.value)}
        />
      )}
    />
  )
}
