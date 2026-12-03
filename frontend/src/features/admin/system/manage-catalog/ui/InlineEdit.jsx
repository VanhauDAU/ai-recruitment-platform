import { PencilIcon } from 'lucide-react'
import { useState } from 'react'
import { IconButton, Input } from '@/shared/ui/core'

/** Chữ sửa ngay trên dòng bảng: bấm bút chì → ô nhập; Enter/rời ô thì lưu, Esc bỏ. */
export default function InlineEdit({ value, label, onSave, maxLength = 255, className }) {
  const [draft, setDraft] = useState(null)
  const commit = () => {
    const next = draft.trim()
    setDraft(null)
    if (next && next !== value) onSave(next)
  }

  if (draft === null) {
    return (
      <span className="inline-flex min-w-0 items-center gap-1">
        <span className={className}>{value}</span>
        <IconButton size="sm" label={label} className="text-fg-subtle" onClick={() => setDraft(value ?? '')}>
          <PencilIcon aria-hidden />
        </IconButton>
      </span>
    )
  }
  return (
    <Input
      size="sm"
      autoFocus
      aria-label={label}
      value={draft}
      maxLength={maxLength}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          commit()
        }
        if (event.key === 'Escape') setDraft(null)
      }}
    />
  )
}
