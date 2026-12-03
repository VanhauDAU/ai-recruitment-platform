import { FilterIcon } from 'lucide-react'
import { useState } from 'react'
import { Badge, Button, CountBadge, Popover } from '@/shared/ui/core'

/**
 * Nút "Bộ lọc" kèm số điều kiện đang dùng, mở popover chứa các ô lọc nâng cao và hàng
 * "Đặt lại" / "Xong". Dùng chung cho danh sách tài khoản và hàng chờ xác thực.
 */
export default function FilterPopover({ label, title, count, resetLabel, doneLabel, onReset, children }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      title={title}
      width="min(560px, calc(100vw - 16px))"
      trigger={(
        <Button icon={<FilterIcon aria-hidden />}>
          {label}
          <CountBadge count={count} />
        </Button>
      )}
    >
      <div className="grid gap-3 pt-2 sm:grid-cols-2">{children}</div>
      <div className="mt-4 flex justify-end gap-2 border-t border-line pt-3">
        <Button size="sm" variant="ghost" disabled={!count} onClick={onReset}>{resetLabel}</Button>
        <Button size="sm" variant="primary" onClick={() => setOpen(false)}>{doneLabel}</Button>
      </div>
    </Popover>
  )
}

/** Hàng chip các điều kiện đang lọc, mỗi chip bỏ được. `chips`: `[{ key, label, value, onRemove }]`. */
export function AppliedFilters({ label, chips }) {
  if (!chips.length) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-subtle px-3 py-2">
      <span className="text-xs text-fg-muted">{label}</span>
      {chips.map((chip) => (
        <Badge key={chip.key} onRemove={chip.onRemove}>{`${chip.label}: ${chip.value}`}</Badge>
      ))}
    </div>
  )
}
