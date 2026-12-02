import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'

/** Bảng màu nhấn từ `registry.accents`; radio gốc của trình duyệt lo bàn phím và ngữ nghĩa. */
export default function AccentPalettePicker({ accents, value, disabled = false, onChange }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0" disabled={disabled}>
      <legend className="sr-only">{m.employer_company_accent_legend()}</legend>
      {accents.map((accent) => (
        <label
          key={accent.key}
          className={cx(
            'inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border bg-surface py-1 pr-3.5 pl-1.5 text-sm font-medium text-fg',
            'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60',
            accent.key === value ? 'border-brand ring-1 ring-brand' : 'border-line hover:border-line-strong',
          )}
        >
          <input
            type="radio"
            name="company-page-accent"
            className="sr-only"
            value={accent.key}
            checked={accent.key === value}
            onChange={() => onChange(accent.key)}
          />
          <span className="size-7 shrink-0 rounded-full" style={{ background: accent.primary }} aria-hidden="true" />
          {accent.label}
        </label>
      ))}
    </fieldset>
  )
}
