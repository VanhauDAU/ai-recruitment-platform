import { ScanIcon, ZoomInIcon, ZoomOutIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { IconButton, LoadingState, SkeletonText } from '@/shared/ui/core'
import { useUploadedCvFile } from '../model/use-uploaded-cv-file'
import './uploaded-cv-pages.css'

const MIN_ZOOM = 1
const MAX_ZOOM = 3
const STEP = 1.25
const RENDER_IDLE_MS = 160
const clamp = (value) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value))

// pdf.js chỉ nạp khi mở CV tải lên; bản legacy chạy được cả Safari cũ trên iPhone.
async function openPdf(blob) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  return pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise
}

function PdfPage({ doc, number, width, renderWidth }) {
  const canvasRef = useRef(null)
  const [ratio, setRatio] = useState(1.414)

  useEffect(() => {
    let task = null
    let cancelled = false
    doc.getPage(number).then((page) => {
      if (cancelled) return
      const base = page.getViewport({ scale: 1 })
      setRatio(base.height / base.width)
      const canvas = canvasRef.current
      const viewport = page.getViewport({ scale: (renderWidth * (window.devicePixelRatio || 1)) / base.width })
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      task = page.render({ canvas, viewport })
      task.promise.catch(() => {})
    })
    return () => {
      cancelled = true
      task?.cancel()
    }
  }, [doc, number, renderWidth])

  return <canvas ref={canvasRef} className="cv-pages__page" style={{ width, height: width * ratio }} />
}

/**
 * CV tải lên (PDF, hoặc DOCX máy chủ đã đổi sang PDF) vẽ bằng pdf.js: mặc định vừa bề rộng
 * khung trên mọi màn hình, phóng to tới 300% bằng nút, chụm hai ngón hoặc Ctrl/⌘ + cuộn.
 * Thay cho trình xem PDF của trình duyệt ở nơi cần vừa khung trên điện thoại.
 */
export default function UploadedCvPages({ publicId, shareToken, source, title, className = '', style }) {
  const { data: blob, isError } = useUploadedCvFile({ publicId, shareToken, source })
  const viewportRef = useRef(null)
  const [doc, setDoc] = useState(null)
  const [failed, setFailed] = useState(false)
  const [fitWidth, setFitWidth] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [renderWidth, setRenderWidth] = useState(0)
  const previousZoom = useRef(1)
  const width = Math.round(fitWidth * zoom)

  useEffect(() => {
    if (!blob) return undefined
    let alive = true
    let opened = null
    // pdfjs 6: giải phóng tài liệu (và worker) qua `loadingTask`, PDFDocumentProxy không còn destroy().
    openPdf(blob).then((pdf) => {
      opened = pdf
      if (alive) setDoc(pdf)
      else pdf.loadingTask.destroy()
    }, () => alive && setFailed(true))
    return () => {
      alive = false
      opened?.loadingTask.destroy()
    }
  }, [blob])

  useEffect(() => {
    const element = viewportRef.current
    if (!element) return undefined
    const measure = () => {
      const style = getComputedStyle(element)
      setFitWidth(element.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [doc])

  // Vẽ lại độ nét khi ngừng thu phóng; trong lúc chụm chỉ giãn canvas bằng CSS cho mượt.
  useEffect(() => {
    const timer = setTimeout(() => setRenderWidth(width), renderWidth ? RENDER_IDLE_MS : 0)
    return () => clearTimeout(timer)
  }, [width, renderWidth])

  // Giữ điểm giữa khung đứng yên khi đổi mức thu phóng.
  useLayoutEffect(() => {
    const element = viewportRef.current
    const ratio = zoom / previousZoom.current
    previousZoom.current = zoom
    if (!element || ratio === 1) return
    const centerX = element.scrollLeft + element.clientWidth / 2
    const centerY = element.scrollTop + element.clientHeight / 2
    element.scrollLeft = centerX * ratio - element.clientWidth / 2
    element.scrollTop = centerY * ratio - element.clientHeight / 2
  }, [zoom])

  useEffect(() => {
    const element = viewportRef.current
    if (!element) return undefined
    let pinch = null
    const distance = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY)
    const onTouchStart = (event) => {
      if (event.touches.length === 2) pinch = { start: distance(event.touches), zoom: previousZoom.current }
    }
    const onTouchMove = (event) => {
      if (!pinch || event.touches.length !== 2) return
      event.preventDefault()
      setZoom(clamp(pinch.zoom * (distance(event.touches) / pinch.start)))
    }
    const onTouchEnd = (event) => {
      if (event.touches.length < 2) pinch = null
    }
    const onWheel = (event) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      setZoom((value) => clamp(value * Math.exp(-event.deltaY / 300)))
    }
    element.addEventListener('touchstart', onTouchStart, { passive: true })
    element.addEventListener('touchmove', onTouchMove, { passive: false })
    element.addEventListener('touchend', onTouchEnd)
    element.addEventListener('touchcancel', onTouchEnd)
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      element.removeEventListener('touchstart', onTouchStart)
      element.removeEventListener('touchmove', onTouchMove)
      element.removeEventListener('touchend', onTouchEnd)
      element.removeEventListener('touchcancel', onTouchEnd)
      element.removeEventListener('wheel', onWheel)
    }
  }, [doc])

  // Vùng có tên ở mọi trạng thái để trình đọc màn hình và kiểm thử tìm được khung CV.
  const frame = { role: 'region', 'aria-label': title || m.ui_cv_uploaded(), style }
  if (isError || failed) {
    return <div {...frame} className={`cv-pages cv-pages--state ${className}`}>{m.ui_cv_file_failed()}</div>
  }
  if (!doc) {
    return (
      <div {...frame} className={`cv-pages cv-pages--state ${className}`}>
        <LoadingState fill label={m.ui_loading_cv()} delay={300} fallback={<SkeletonText lines={12} />} />
      </div>
    )
  }
  return (
    <div {...frame} className={`cv-pages ${className}`}>
      <div className="cv-pages__toolbar" role="group" aria-label={m.ui_zoom()}>
        <IconButton size="sm" label={m.ui_zoom_out()} disabled={zoom <= MIN_ZOOM + 0.001} onClick={() => setZoom((value) => clamp(value / STEP))}>
          <ZoomOutIcon aria-hidden />
        </IconButton>
        <output className="cv-pages__level" aria-live="polite">{Math.round(zoom * 100)}%</output>
        <IconButton size="sm" label={m.ui_zoom_in()} disabled={zoom >= MAX_ZOOM - 0.001} onClick={() => setZoom((value) => clamp(value * STEP))}>
          <ZoomInIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" label={m.ui_zoom_fit()} disabled={zoom === 1} onClick={() => setZoom(1)}>
          <ScanIcon aria-hidden />
        </IconButton>
      </div>
      <div ref={viewportRef} className="cv-pages__viewport">
        {width > 0 && renderWidth > 0 && Array.from({ length: doc.numPages }, (_, index) => (
          <PdfPage key={index} doc={doc} number={index + 1} width={width} renderWidth={renderWidth} />
        ))}
      </div>
    </div>
  )
}
