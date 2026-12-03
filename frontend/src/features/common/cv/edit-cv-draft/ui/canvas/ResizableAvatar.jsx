import { useRef, useState } from 'react'
import { getCvUiText } from '@/entities/cv/cv'
import { Tooltip } from '@/shared/ui/core'

function clampAvatarSize(value) {
  const number = Number(value)
  return Math.min(80, Math.max(20, Number.isFinite(number) ? number : 28))
}

function avatarPosition(value) {
  const number = Number(value)
  return Math.min(100, Math.max(0, Number.isFinite(number) ? number : 50))
}

function avatarZoom(value) {
  const number = Number(value)
  return Math.min(3, Math.max(1, Number.isFinite(number) ? number : 1))
}

// Kéo góc để đổi cỡ ảnh: cỡ tạm chỉ sống trong lúc kéo, thả tay mới ghi vào CV
// (một bước hoàn tác); ngoài lúc kéo luôn hiện đúng cỡ đã lưu trong CV.
export default function ResizableAvatar({ avatar, personal, locale, onOpen, onSizeChange }) {
  const [dragSize, setDragSize] = useState(null)
  const size = dragSize ?? clampAvatarSize(personal.avatar_size_mm)
  const resizeRef = useRef(null)

  const startResize = (event) => {
    event.preventDefault()
    event.stopPropagation()
    const rect = event.currentTarget.parentElement.getBoundingClientRect()
    resizeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startSize: size,
      nextSize: size,
      pixelsPerMm: Math.max(rect.width / size, 0.1),
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const resize = (event) => {
    const state = resizeRef.current
    if (!state || state.pointerId !== event.pointerId) return
    const nextSize = clampAvatarSize(Math.round((state.startSize + ((event.clientX - state.startX) / state.pixelsPerMm)) * 2) / 2)
    state.nextSize = nextSize
    setDragSize(nextSize)
  }
  const finishResize = (event) => {
    const state = resizeRef.current
    if (!state || state.pointerId !== event.pointerId) return
    resizeRef.current = null
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    onSizeChange(state.nextSize)
    setDragSize(null)
  }

  const position = {
    x: avatarPosition(personal.avatar_position?.x),
    y: avatarPosition(personal.avatar_position?.y),
  }
  const zoom = avatarZoom(personal.avatar_zoom)

  return <div className="group/avatar relative mx-auto" style={{ width: `${size}mm`, height: `${size}mm` }}>
    <button type="button" aria-label="Cập nhật ảnh đại diện" onClick={onOpen} className="h-full w-full cursor-pointer overflow-hidden rounded-full focus:ring-2 focus:ring-[var(--cv-theme)]">
      {avatar?.url
        ? <img src={avatar.url} alt={getCvUiText('upload_avatar', locale)} draggable={false} className="h-full w-full object-cover" style={{ objectPosition: `${position.x}% ${position.y}%`, transform: `scale(${zoom})`, transformOrigin: `${position.x}% ${position.y}%` }} />
        : <span className="flex h-full w-full items-center justify-center rounded-full bg-slate-200 px-2 text-center text-xs">{getCvUiText('upload_avatar', locale)}</span>}
    </button>
    <Tooltip content="Kéo để đổi kích thước ảnh">
      <button
        type="button"
        aria-label="Thay đổi kích thước ảnh đại diện"
        className="cv-avatar-resize-handle absolute -bottom-1.5 -right-1.5 z-20 flex h-6 w-6 touch-none cursor-nwse-resize items-center justify-center rounded-full border-2 border-white bg-[var(--cv-theme)] text-xs font-black text-white shadow-md"
        onPointerDown={startResize}
        onPointerMove={resize}
        onPointerUp={finishResize}
        onPointerCancel={finishResize}
      >↘</button>
    </Tooltip>
  </div>
}
