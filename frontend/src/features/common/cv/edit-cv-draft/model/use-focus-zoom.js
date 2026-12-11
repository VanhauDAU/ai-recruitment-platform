import { useCallback, useEffect, useRef } from 'react'
import { isFormatToolbarFocus } from './format-target'

const READABLE_ZOOM = 0.75
const SIDE_GAP_PX = 8
const TAP_CLICK_DELAY_MS = 150

function editableIn(area, element) {
  return Boolean(element?.isContentEditable && area?.contains(element))
}

// Điện thoại: chạm vào một ô chữ thì phóng to vừa cột chứa ô đó (tối thiểu cỡ đọc được), rời khỏi CV thì trả lại.
export function useFocusZoom({ areaRef, enabled, zoom, setZoom }) {
  const restoreRef = useRef(null)
  const zoomRef = useRef(zoom)
  const pendingRef = useRef(null)
  const alignRef = useRef(false)
  const deferredRef = useRef(null)

  useEffect(() => {
    zoomRef.current = zoom
    const field = pendingRef.current
    const area = areaRef.current
    if (!field || !area?.contains(field)) return
    pendingRef.current = null
    const region = field.closest('[data-cv-region]') || field
    const areaBox = area.getBoundingClientRect()
    const regionBox = region.getBoundingClientRect()
    const fieldBox = field.getBoundingClientRect()
    const left = alignRef.current ? area.scrollLeft + regionBox.left - areaBox.left - SIDE_GAP_PX : 0
    const top = area.scrollTop + fieldBox.top - areaBox.top - areaBox.height * 0.25
    area.scrollTo({ left: Math.max(0, left), top: Math.max(0, top) })
  }, [areaRef, zoom])

  const onFocus = useCallback((event) => {
    const area = areaRef.current
    const field = event.target
    if (!enabled || !editableIn(area, field)) return
    const region = field.closest('[data-cv-region]')
    const regionWidth = region ? region.getBoundingClientRect().width / zoomRef.current : 0
    const fitRegion = regionWidth ? (area.clientWidth - 2 * SIDE_GAP_PX) / regionWidth : READABLE_ZOOM
    const target = Math.round(Math.min(1, Math.max(READABLE_ZOOM, fitRegion)) * 100) / 100
    if (target <= zoomRef.current + 0.01) return
    // Phóng sau cú click của lần chạm: đổi kích thước ngay lúc focus khiến click rơi vào phần tử khác.
    clearTimeout(deferredRef.current?.timer)
    const apply = () => {
      clearTimeout(deferredRef.current?.timer)
      deferredRef.current = null
      if (globalThis.document.activeElement !== field) return
      if (restoreRef.current === null) restoreRef.current = zoomRef.current
      pendingRef.current = field
      alignRef.current = true
      setZoom(target)
    }
    deferredRef.current = { apply, timer: setTimeout(apply, TAP_CLICK_DELAY_MS) }
  }, [areaRef, enabled, setZoom])

  const onClick = useCallback(() => deferredRef.current?.apply(), [])
  useEffect(() => () => clearTimeout(deferredRef.current?.timer), [])

  const onBlur = useCallback((event) => {
    if (!enabled || restoreRef.current === null) return
    const field = event.target
    globalThis.requestAnimationFrame(() => {
      const area = areaRef.current
      const active = globalThis.document.activeElement
      if (editableIn(area, active) || isFormatToolbarFocus(active) || restoreRef.current === null) return
      const previous = restoreRef.current
      restoreRef.current = null
      pendingRef.current = field
      alignRef.current = false
      setZoom(previous)
    })
  }, [areaRef, enabled, setZoom])

  const forget = useCallback(() => { restoreRef.current = null }, [])
  return { onFocus, onBlur, onClick, forget }
}
