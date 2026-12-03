import { closestCenter, pointerWithin } from '@dnd-kit/core'
import { createContext } from 'react'

// DnD id dùng chung một không gian tên: canvas ("section:", "item:", "region:"),
// sơ đồ bố cục ("mini-section:", "mini-region:") và bảng thêm mục ("new:<key>").
export function parseDndId(value) {
  const [type, sectionId, itemId] = String(value).split(':')
  return { type, sectionId, itemId }
}

const SECTION_TARGETS = new Set(['section', 'region', 'mini-section', 'mini-region'])

// Chỉ những chỗ thả hợp lệ cho thứ đang kéo: mục/khối mới chỉ thả vào mục hoặc
// vùng; nội dung chỉ đổi chỗ trong chính mục của nó. Ưu tiên chỗ con trỏ đang
// nằm trên (mục hơn vùng), không có thì lấy chỗ gần nhất (bàn phím).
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
    // Con trỏ ở khoảng trống giữa các mục của một vùng: lấy mục gần nhất trong vùng
    // đó (dưới mục cuối thì thành "thả xuống dưới mục cuối"); vùng trống thì thả vào vùng.
    const region = within[0]
    const inRegion = droppableContainers.filter((container) => container.data?.current?.regionKey === region.id)
    return inRegion.length ? closestCenter({ ...scoped, droppableContainers: inRegion }) : [region]
  }
  return closestCenter(scoped)
}

// Chèn trước hay sau mục đang trỏ: nửa trên → trước, nửa dưới → sau.
export function dropPosition(over, pointerY) {
  if (!over?.rect || pointerY == null) return 'before'
  return pointerY < over.rect.top + over.rect.height / 2 ? 'before' : 'after'
}

export const DropHintContext = createContext(null)
