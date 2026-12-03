import { GripVerticalIcon, PlusIcon } from 'lucide-react'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { getOrderedItems, getSectionDisplayName } from '@/entities/cv/cv'
import { DropHintContext, cvCollisionDetection, dropPosition, parseDndId } from '../model/drop-hint'

// Toạ độ dọc của con trỏ trong lúc kéo (chuột hoặc chạm).
function pointerY({ activatorEvent, delta }) {
  const start = activatorEvent?.touches?.[0]?.clientY ?? activatorEvent?.clientY
  return start == null ? null : start + (delta?.y || 0)
}

function hintFor(event) {
  const { active, over } = event
  if (!over || parseDndId(active.id).type === 'item') return null
  const target = parseDndId(over.id)
  return { overId: over.id, position: ['region', 'mini-region'].includes(target.type) ? 'end' : dropPosition(over, pointerY(event)) }
}

// Chỗ thả: vào vùng thì cuối vùng; vào mục thì ngay trước hoặc ngay sau mục đó
// (theo nửa trên/dưới mà con trỏ đang nằm).
function dropTarget(regions, target, position) {
  if (['region', 'mini-region'].includes(target.type)) {
    const region = regions.find((candidate) => candidate.id === target.sectionId)
    return region ? { regionId: region.id, index: region.section_instance_ids.length } : null
  }
  const region = regions.find((candidate) => (candidate.section_instance_ids || []).includes(target.sectionId))
  if (!region) return null
  return { regionId: region.id, index: region.section_instance_ids.indexOf(target.sectionId) + (position === 'after' ? 1 : 0) }
}

function dragLabel(document, activeId) {
  const content = document.content_json
  const source = parseDndId(activeId)
  if (source.type === 'new') return getSectionDisplayName(source.sectionId, content.locale)
  const section = content.sections.find((candidate) => candidate.instance_id === source.sectionId)
  if (['section', 'mini-section'].includes(source.type)) return section?.title || getSectionDisplayName(section?.section_key, content.locale) || 'Mục CV'
  const item = section?.items.find((candidate) => candidate.item_id === source.itemId)
  return item?.role || item?.name || item?.title || item?.value || 'Nội dung CV'
}

/**
 * Kéo thả của trình sửa CV: thêm mục mới từ bảng công cụ, chuyển mục giữa các vùng,
 * đổi thứ tự nội dung trong một mục. Vẽ vạch chỉ báo chỗ thả (DropHintContext) và
 * bóng kéo; kết quả thả báo lên qua `onAddSection`, `onMoveSection`, `onMoveItem`.
 */
export default function BuilderDndContext({ document, onAddSection, onMoveSection, onMoveItem, children }) {
  const [activeDrag, setActiveDrag] = useState(null)
  // Chỗ sẽ thả: trước/sau một mục hoặc cuối một vùng — vẽ vạch chỉ báo trên CV.
  const [dropHint, setDropHint] = useState(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const endDrag = () => {
    setActiveDrag(null)
    setDropHint(null)
  }

  const handleDragEnd = (event) => {
    const { active, over } = event
    const hint = hintFor(event)
    endDrag()
    if (!over || active.id === over.id) return
    const source = parseDndId(active.id)
    const target = parseDndId(over.id)
    const regions = document.layout_json.regions
    if (source.type === 'new') {
      const placement = dropTarget(regions, target, hint?.position)
      if (placement) onAddSection(source.sectionId, placement)
    } else if (['section', 'mini-section'].includes(source.type)) {
      const placement = dropTarget(regions, target, hint?.position)
      if (placement) onMoveSection(source.sectionId, placement)
    } else if (source.type === 'item' && target.type === 'item' && source.sectionId === target.sectionId) {
      const section = document.content_json.sections.find((candidate) => candidate.instance_id === source.sectionId)
      const targetIndex = getOrderedItems(document, section).findIndex((item) => item.item_id === target.itemId)
      onMoveItem(source.sectionId, source.itemId, targetIndex)
    }
  }

  const updateDropHint = (event) => {
    const next = hintFor(event)
    setDropHint((current) => (current?.overId === next?.overId && current?.position === next?.position ? current : next))
  }

  const dragPreview = activeDrag && dragLabel(document, activeDrag)

  return <DndContext sensors={sensors} collisionDetection={cvCollisionDetection} autoScroll={{ threshold: { x: 0, y: 0.12 }, acceleration: 6 }} onDragStart={({ active }) => setActiveDrag(active.id)} onDragMove={updateDropHint} onDragOver={updateDropHint} onDragCancel={endDrag} onDragEnd={handleDragEnd}>
    <DropHintContext value={activeDrag ? dropHint : null}>{children}</DropHintContext>
    {globalThis.document && createPortal(<DragOverlay dropAnimation={null} zIndex={1200}>{/* Bóng kéo nằm dưới con trỏ để không che vạch chỉ báo chỗ thả. */}{dragPreview && <div className="mt-7 flex w-max max-w-64 cursor-grabbing items-center gap-2 rounded-lg border-2 border-emerald-500 bg-white/95 px-3 py-1.5 text-sm font-bold text-slate-800 shadow-xl">{parseDndId(activeDrag).type === 'new' ? <PlusIcon className="shrink-0 text-emerald-600" /> : <GripVerticalIcon className="shrink-0" />}<span className="truncate">{dragPreview}</span></div>}</DragOverlay>, globalThis.document.body)}
  </DndContext>
}
