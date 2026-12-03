import {
  MaximizeIcon,
  MinimizeIcon,
  RotateCwIcon,
  ShrinkIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { Button, IconButton } from '@/shared/ui/core'
import './document-viewer.css'

const MIN_ZOOM = 50
const MAX_ZOOM = 400
const ZOOM_STEP = 25

const clampZoom = (value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))

/**
 * Kích thước hiển thị theo khung xem. Ảnh xoay 90°/270° đổi chiều rộng–cao nên khung bọc mang
 * kích thước sau khi xoay để vùng cuộn khớp với ảnh. 100% = ảnh (đã xoay) rộng bằng khung.
 */
function imageLayout({ natural, box, rotation, fit, zoom }) {
  if (!natural || !box?.width || !box?.height) return null
  const sideways = rotation % 180 !== 0
  const width = sideways ? natural.height : natural.width
  const height = sideways ? natural.width : natural.height
  const scale = fit
    ? Math.min(1, box.width / width, box.height / height)
    : (box.width / width) * (zoom / 100)
  return {
    frame: { width: width * scale, height: height * scale },
    image: {
      width: natural.width * scale,
      height: natural.height * scale,
      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
    },
  }
}

/** Khung xem ảnh giấy tờ có phóng/thu, xoay, toàn màn hình. Nơi dùng đặt `key` theo ảnh để về mặc định khi đổi ảnh. */
export default function DocumentImageViewer({ src, alt, onError }) {
  const viewerRef = useRef(null)
  const canvasRef = useRef(null)
  const [zoom, setZoom] = useState(100)
  const [fit, setFit] = useState(true)
  const [rotation, setRotation] = useState(0)
  const [natural, setNatural] = useState(null)
  const [box, setBox] = useState(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const node = canvasRef.current
    if (!node || typeof ResizeObserver !== 'function') return undefined
    const observer = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === viewerRef.current)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const changeZoom = (delta) => {
    setFit(false)
    setZoom((current) => clampZoom((fit ? 100 : current) + delta))
  }
  const resetZoom = () => {
    setFit(false)
    setZoom(100)
  }
  const fitImage = () => {
    setZoom(100)
    setFit(true)
  }
  const rotate = () => setRotation((current) => (current + 90) % 360)
  const toggleFullscreen = () => (
    document.fullscreenElement === viewerRef.current
      ? document.exitFullscreen()
      : viewerRef.current?.requestFullscreen?.()
  )

  const shortcuts = {
    '+': () => changeZoom(ZOOM_STEP),
    '=': () => changeZoom(ZOOM_STEP),
    '-': () => changeZoom(-ZOOM_STEP),
    0: resetZoom,
    f: fitImage,
    r: rotate,
  }
  const handleKeyDown = (event) => {
    const action = shortcuts[event.key.toLowerCase()]
    if (!action) return
    event.preventDefault()
    action()
  }
  const handleWheel = (event) => {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    changeZoom(event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)
  }

  const zoomLabel = fit ? 'Vừa khung' : `${zoom}%`
  const layout = imageLayout({ natural, box, rotation, fit, zoom })

  return (
    <div ref={viewerRef} className="document-viewer grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center justify-end gap-1" role="toolbar" aria-label="Điều khiển phóng thu giấy tờ">
        <IconButton size="sm" label="Thu nhỏ giấy tờ" disabled={!fit && zoom <= MIN_ZOOM} onClick={() => changeZoom(-ZOOM_STEP)}>
          <ZoomOutIcon aria-hidden />
        </IconButton>
        <span
          role="status"
          className="min-w-16 text-center text-sm font-semibold tabular-nums text-fg-muted"
          title="Giữ Ctrl/⌘ và cuộn chuột để phóng to hoặc thu nhỏ."
        >
          {zoomLabel}
        </span>
        <IconButton size="sm" label="Phóng to giấy tờ" disabled={!fit && zoom >= MAX_ZOOM} onClick={() => changeZoom(ZOOM_STEP)}>
          <ZoomInIcon aria-hidden />
        </IconButton>
        <Button size="sm" variant="ghost" aria-label="Hiển thị giấy tờ ở mức 100 phần trăm" onClick={resetZoom}>100%</Button>
        <Button
          size="sm"
          variant={fit ? 'outline' : 'ghost'}
          icon={<ShrinkIcon aria-hidden />}
          aria-label="Đưa toàn bộ giấy tờ vừa khung xem"
          aria-pressed={fit}
          onClick={fitImage}
        >
          Vừa khung
        </Button>
        <IconButton size="sm" label={m.admin_company_verify_rotate()} onClick={rotate}>
          <RotateCwIcon aria-hidden />
        </IconButton>
        <IconButton
          size="sm"
          label={isFullscreen ? 'Thoát toàn màn hình' : 'Xem giấy tờ toàn màn hình'}
          disabled={!document.fullscreenEnabled}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? <MinimizeIcon aria-hidden /> : <MaximizeIcon aria-hidden />}
        </IconButton>
      </div>

      <div
        ref={canvasRef}
        className="document-viewer__canvas"
        tabIndex={0}
        role="region"
        aria-label={`Vùng xem ${alt}. Dùng phím cộng hoặc trừ để zoom, phím 0 để về 100%, phím F để vừa khung.`}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
      >
        <div className="relative m-auto" style={layout?.frame}>
          <img
            src={src}
            alt={alt}
            draggable={false}
            className={layout ? 'absolute top-1/2 left-1/2 max-w-none select-none' : 'block max-w-full select-none'}
            style={layout?.image}
            onLoad={(event) => setNatural({
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            })}
            onError={onError}
          />
        </div>
      </div>
    </div>
  )
}
