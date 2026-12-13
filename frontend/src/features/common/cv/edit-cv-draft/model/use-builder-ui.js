import { useState } from 'react'

const A4_WIDTH_PX = 794
const CANVAS_GUTTER_PX = 20

export function fitZoom(isDesktop) {
  if (isDesktop) return 0.8
  const width = globalThis.innerWidth || 390
  return Math.max(0.3, Math.min(0.8, Math.floor(((width - CANVAS_GUTTER_PX) / A4_WIDTH_PX) * 100) / 100))
}

export function useBuilderUi(initialZoom = 0.8) {
  const [activeTool, setActiveTool] = useState('design')
  const [zoom, setZoom] = useState(initialZoom)
  return {
    activeTool,
    setActiveTool,
    zoom,
    zoomIn: () => setZoom((value) => Math.min(1.25, Number((value + 0.1).toFixed(2)))),
    zoomOut: () => setZoom((value) => Math.max(0.3, Number((value - 0.1).toFixed(2)))),
    fit: (value = 0.8) => setZoom(value),
  }
}
