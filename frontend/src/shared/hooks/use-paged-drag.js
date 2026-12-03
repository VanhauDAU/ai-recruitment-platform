import { useRef, useState } from 'react'

export function chunkItems(items, size) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, i * size + size))
}

// Carousel phân trang kéo được bằng pointer: quản lý page, drag offset và
// chặn click phát sinh ngay sau khi thả kéo. `loop`: qua trang cuối thì về trang
// đầu (và ngược lại) thay vì dừng ở hai đầu.
export function usePagedDrag(totalPages, { loop = false } = {}) {
  const [page, setPage] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const dragState = useRef({ active: false, startX: 0, width: 0, dragged: false, suppressClickUntil: 0 })
  const lastPage = Math.max(0, totalPages - 1)

  // Số trang giảm (dữ liệu đổi): kéo trang đang xem về trang cuối còn lại.
  if (page > lastPage) setPage(lastPage)

  function go(delta) {
    setPage((p) => (loop && totalPages > 1 ? (p + delta + totalPages) % totalPages : Math.min(Math.max(p + delta, 0), lastPage)))
  }

  function startDrag(e) {
    if (totalPages <= 1 || (e.button != null && e.button !== 0)) return
    dragState.current = {
      ...dragState.current,
      active: true,
      startX: e.clientX,
      width: e.currentTarget.clientWidth,
      dragged: false,
    }
    setIsDragging(true)
  }

  function moveDrag(e) {
    if (!dragState.current.active) return
    const delta = e.clientX - dragState.current.startX
    if (Math.abs(delta) > 5 && !dragState.current.dragged) {
      dragState.current.dragged = true
      e.currentTarget.setPointerCapture?.(e.pointerId)
    }
    const limit = Math.max(80, dragState.current.width * 0.35)
    setDragOffset(Math.min(Math.max(delta, -limit), limit))
  }

  function endDrag(e) {
    if (!dragState.current.active) return
    const delta = e.clientX - dragState.current.startX
    const threshold = Math.min(120, Math.max(56, dragState.current.width * 0.16))
    const dragged = dragState.current.dragged
    if (delta <= -threshold) go(1)
    if (delta >= threshold) go(-1)
    dragState.current = {
      ...dragState.current,
      active: false,
      dragged: false,
      suppressClickUntil: dragged ? Date.now() + 160 : 0,
    }
    setDragOffset(0)
    setIsDragging(false)
  }

  function cancelDrag() {
    if (!dragState.current.active) return
    dragState.current = { ...dragState.current, active: false, dragged: false }
    setDragOffset(0)
    setIsDragging(false)
  }

  function suppressClickAfterDrag(e) {
    if (Date.now() >= dragState.current.suppressClickUntil) return
    e.preventDefault()
    e.stopPropagation()
  }

  return {
    page,
    dragOffset,
    isDragging,
    canPrev: loop ? lastPage > 0 : page > 0,
    canNext: loop ? lastPage > 0 : page < lastPage,
    goPrev: () => go(-1),
    goNext: () => go(1),
    dragHandlers: {
      onPointerDown: startDrag,
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
      onPointerCancel: cancelDrag,
      onClickCapture: suppressClickAfterDrag,
    },
  }
}
