import { getRendererContract } from '@/entities/cv/cv'
import { cx } from '@/shared/lib/cx'

const TONES = { plain: 'bg-line', tint: 'bg-line-strong', band: 'bg-fg-faint' }
const ACTIVE_TONES = { plain: 'bg-brand-soft', tint: 'bg-brand/30', band: 'bg-brand' }

// Sơ đồ nhỏ của một layout từ registry (hàng, độ rộng, tông màu vùng); chấm tròn
// ở vùng đầu tiên nghĩa là layout có ảnh đại diện.
export default function LayoutSchematic({ rendererKey, active = false, className }) {
  const contract = getRendererContract(rendererKey)
  const rows = [...new Set(contract.regions.map((region) => region.row))].sort()
  const tones = active ? ACTIVE_TONES : TONES
  return (
    <div aria-hidden="true" className={cx('flex aspect-[210/297] flex-col gap-1 rounded-md border border-line bg-surface p-1.5', className)}>
      {rows.map((row, index) => (
        <div key={row} className={cx('flex gap-1', index === rows.length - 1 ? 'flex-1' : 'h-1/5')}>
          {contract.regions.filter((region) => region.row === row).map((region, regionIndex) => (
            <div key={region.id} className={cx('relative rounded-sm', tones[region.tone] || tones.plain)} style={{ width: `${region.width}%` }}>
              {contract.avatar && index === 0 && regionIndex === 0 && <span className="absolute left-1 top-1 size-2.5 rounded-full bg-surface ring-1 ring-line-strong" />}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
