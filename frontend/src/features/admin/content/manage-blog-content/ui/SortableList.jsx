import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVerticalIcon } from 'lucide-react'
import { useState } from 'react'
import { cx } from '@/shared/lib/cx'

function SortableRow({ id, disabled, handleLabel, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, disabled })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx('flex items-center gap-3 border-b border-line px-2 py-2 last:border-b-0 sm:px-3', isDragging && 'relative z-10 bg-brand-soft opacity-40')}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={handleLabel}
        title={handleLabel}
        className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-md text-fg-faint hover:bg-subtle hover:text-fg active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
      >
        <GripVerticalIcon aria-hidden className="size-4" />
      </button>
      {children}
    </li>
  )
}

/**
 * Danh sách kéo thả bằng tay nắm (chuột, chạm giữ, hoặc Space + phím mũi tên). `onReorder(activeId,
 * overId)` khi thả; `renderRow(row)` vẽ phần còn lại của dòng; `overlay(row)` là bóng kéo.
 */
export default function SortableList({ rows, ariaLabel, disabled, handleLabel, renderRow, overlay, overlayTestId, onReorder }) {
  const [activeId, setActiveId] = useState(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const active = rows.find((row) => row.public_id === activeId)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={(event) => setActiveId(event.active.id)}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={({ active: dragged, over }) => {
        setActiveId(null)
        if (over && dragged.id !== over.id) onReorder(dragged.id, over.id)
      }}
    >
      <SortableContext items={rows.map((row) => row.public_id)} strategy={verticalListSortingStrategy}>
        <ol aria-label={ariaLabel}>
          {rows.map((row) => (
            <SortableRow key={row.public_id} id={row.public_id} disabled={disabled} handleLabel={handleLabel(row)}>
              {renderRow(row)}
            </SortableRow>
          ))}
        </ol>
      </SortableContext>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
        {active && (
          <div data-testid={overlayTestId} aria-hidden className="flex max-w-md items-center gap-3 rounded-lg border border-brand bg-surface px-3 py-2 shadow-overlay">
            <GripVerticalIcon className="size-4 shrink-0 text-brand-strong" />
            <div className="min-w-0">{overlay(active)}</div>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}
