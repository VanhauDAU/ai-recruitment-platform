import { closestCenter, pointerWithin } from '@dnd-kit/core'
import { createContext } from 'react'

export function parseDndId(value) {
  const [type, sectionId, itemId] = String(value).split(':')
  return { type, sectionId, itemId }
}

const SECTION_TARGETS = new Set(['section', 'region', 'mini-section', 'mini-region'])

export function cvCollisionDetection(args) {
  const source = parseDndId(args.active.id)
  const droppableContainers = args.droppableContainers.filter((container) => {
    const target = parseDndId(container.id)
    if (source.type === 'item') return target.type === 'item' && target.sectionId === source.sectionId
    return SECTION_TARGETS.has(target.type) && container.id !== args.active.id
  })
  const scoped = { ...args, droppableContainers }
  const within = args.pointerCoordinates ? pointerWithin(scoped) : []
  if (within.length) {
    const section = within.find((collision) => ['section', 'mini-section', 'item'].includes(parseDndId(collision.id).type))
    if (section) return [section]
    const region = within[0]
    const inRegion = droppableContainers.filter((container) => container.data?.current?.regionKey === region.id)
    return inRegion.length ? closestCenter({ ...scoped, droppableContainers: inRegion }) : [region]
  }
  return closestCenter(scoped)
}

export function dropPosition(over, pointerY) {
  if (!over?.rect || pointerY == null) return 'before'
  return pointerY < over.rect.top + over.rect.height / 2 ? 'before' : 'after'
}

export const DropHintContext = createContext(null)

// Nội dung dài chia qua hai trang: mảnh sau có id riêng (thêm offset) nhưng vẫn tách ra đúng mục/nội dung.
export function sortableItemId(section, item) {
  const start = section.slices?.[item.item_id]?.start
  return `item:${section.instance_id}:${item.item_id}${start ? `:${start}` : ''}`
}
