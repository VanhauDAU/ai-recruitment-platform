import { useCallback, useMemo, useRef } from 'react'

const MOVABLE = '[data-section-id], [data-cv-item-id]'

function keyOf(element) {
  return element.dataset.cvItemId ? `item:${element.dataset.cvItemId}` : `section:${element.dataset.sectionId}`
}

function movableElements(root) {
  // Bỏ lớp đo bản in (ẩn) — chỉ phần tử ứng viên nhìn thấy mới cần trượt.
  return [...root.querySelectorAll(MOVABLE)].filter((element) => !element.closest('.cv-document-preview__print-layer'))
}

// Đổi thứ tự bằng nút lên/xuống: ghi vị trí trước khi đổi rồi cho các mục trượt từ
// chỗ cũ tới chỗ mới (FLIP), để ứng viên thấy mục đã đi đâu thay vì nhảy tức thì.
export function useFlipMove(rootRef, zoom = 1) {
  const snapshotRef = useRef(null)

  const capture = useCallback((focusKey) => {
    const root = rootRef.current
    if (!root) return
    const tops = new Map()
    for (const element of movableElements(root)) {
      const key = keyOf(element)
      if (!tops.has(key)) tops.set(key, element.getBoundingClientRect().top)
    }
    snapshotRef.current = { tops, focusKey }
  }, [rootRef])

  const play = useCallback(() => {
    const snapshot = snapshotRef.current
    const root = rootRef.current
    snapshotRef.current = null
    if (!snapshot || !root) return
    const reduceMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const seen = new Set()
    let focused = null
    for (const element of movableElements(root)) {
      const key = keyOf(element)
      if (seen.has(key)) continue
      seen.add(key)
      if (key === snapshot.focusKey) focused = element
      const before = snapshot.tops.get(key)
      if (before === undefined || reduceMotion || !element.animate) continue
      // Canvas bị thu phóng bằng transform: quy đổi độ lệch màn hình về toạ độ CV.
      const delta = (before - element.getBoundingClientRect().top) / (zoom || 1)
      if (Math.abs(delta) < 1) continue
      element.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 220, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' })
    }
    focused?.scrollIntoView?.({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [rootRef, zoom])

  return useMemo(() => ({ capture, play }), [capture, play])
}
