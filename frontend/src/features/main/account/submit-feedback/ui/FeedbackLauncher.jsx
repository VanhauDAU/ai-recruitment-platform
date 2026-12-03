import { MessageCircleIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { Tooltip } from '@/shared/ui/core'
import FeedbackModal from './FeedbackModal'

// Robot tải lười: màn hẹp (dưới 1024px) không tải. Ở đó trang chi tiết việc làm đã có
// robot "Xem độ phù hợp" đứng ngay trên nút này.
const FeedbackMascot = lazy(() => import('./FeedbackMascot'))

// Vị trí theo trang: trang thường nằm trên thanh tab dưới (--page-bottom-bar-height);
// trình chỉnh sửa CV nằm ngay trên cụm zoom (CanvasZoomControls: bottom-20 / lg:bottom-5).
const PLACEMENT = {
  page: 'right-4 md:right-6',
  editor: 'right-3 bottom-[8.5rem] lg:right-5 lg:bottom-[4.5rem]',
}
const PAGE_BOTTOM_EXPR = 'clamp(1.25rem, 3vw, 2rem) + var(--page-bottom-bar-height, 0px) + env(safe-area-inset-bottom, 0px)'
const PAGE_BOTTOM = { bottom: `calc(${PAGE_BOTTOM_EXPR})` }
// Chân robot (khung 64px, chân ở ~93%) chạm mép trên nút cao 2.5rem.
const MASCOT_BOTTOM = `calc(${PAGE_BOTTOM_EXPR} + 2.5rem - 3px)`

/**
 * Nút nhỏ góc phải dưới mở form góp ý & báo lỗi (phía ứng viên). `mascot` bật robot đứng
 * trên nút (MainLayout tắt ở trang chủ vì đã có robot hero).
 */
export default function FeedbackLauncher({ placement = 'page', mascot = false }) {
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const wide = useMediaQuery('(min-width: 1024px)')
  const showMascot = mascot && placement === 'page' && wide

  return (
    <>
      <Tooltip content={m.candidate_feedback_launcher()} side="left">
        <button
          type="button"
          aria-label={m.candidate_feedback_launcher()}
          onClick={() => setOpen(true)}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          style={placement === 'page' ? PAGE_BOTTOM : undefined}
          className={`feedback-launcher fixed z-30 ${PLACEMENT[placement]}`}
        >
          <MessageCircleIcon aria-hidden />
          <span className="feedback-launcher__label">{m.candidate_feedback_launcher()}</span>
        </button>
      </Tooltip>
      {showMascot && (
        <Suspense fallback={null}>
          <FeedbackMascot bottom={MASCOT_BOTTOM} launcherHovered={hovered} onOpenFeedback={() => setOpen(true)} />
        </Suspense>
      )}
      <FeedbackModal open={open} onClose={() => setOpen(false)} />
    </>
  )
}
