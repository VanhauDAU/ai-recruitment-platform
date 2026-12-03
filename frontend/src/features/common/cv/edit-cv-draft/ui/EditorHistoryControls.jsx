import { Redo2Icon, Undo2Icon } from 'lucide-react'
import { Button } from '@/shared/ui/core'

export default function EditorHistoryControls({ canUndo, canRedo, disabled, onUndo, onRedo }) {
  return (
    <div className="flex items-center gap-1" aria-label="Lịch sử chỉnh sửa">
      <Button size="xs" aria-label="Hoàn tác" icon={<Undo2Icon />} disabled={disabled || !canUndo} onClick={onUndo}>Hoàn tác</Button>
      <Button size="xs" aria-label="Làm lại" icon={<Redo2Icon />} disabled={disabled || !canRedo} onClick={onRedo}>Làm lại</Button>
    </div>
  )
}
