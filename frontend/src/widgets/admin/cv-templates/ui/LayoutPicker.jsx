import { RENDERER_CONTRACTS } from '@/entities/cv/cv'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import LayoutSchematic from './LayoutSchematic'

// Chọn một trong các layout của registry (value/onChange, dùng được trong FormField).
// Số cột theo bề rộng khối chứa (container query): cùng một bảng nằm gọn trong cột thiết
// lập hẹp lẫn hộp thoại rộng.
export default function LayoutPicker({ value, onChange, disabled = false }) {
  return (
    <div className="@container">
      <div role="radiogroup" aria-label={m.admin_cv_layout()} className="grid grid-cols-4 gap-2 @xl:grid-cols-8">
        {Object.values(RENDERER_CONTRACTS).map((contract) => {
          const active = value === contract.key
          return (
            <button
              key={contract.key}
              type="button"
              role="radio"
              aria-checked={active}
              title={contract.label}
              disabled={disabled}
              onClick={() => onChange?.(contract.key)}
              className={cx(
                'min-w-0 rounded-lg border p-1.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60',
                active ? 'border-brand bg-brand-soft ring-2 ring-brand/15' : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <LayoutSchematic rendererKey={contract.key} active={active} />
              <span className={cx('mt-1.5 line-clamp-2 block text-[11px] font-semibold leading-tight', active ? 'text-brand-strong' : 'text-fg-muted')}>
                {contract.label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
