import { MessageCircleIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { Tooltip } from '@/shared/ui/core'
import FeedbackModal from './FeedbackModal'

const FeedbackMascot = lazy(() => import('./FeedbackMascot'))

const PLACEMENT = {
  page: 'right-4 md:right-6',
  editor: 'right-3 bottom-[8.5rem] lg:right-5 lg:bottom-[4.5rem]',
}
const PAGE_BOTTOM_EXPR = 'clamp(1.25rem, 3vw, 2rem) + var(--page-bottom-bar-height, 0px) + env(safe-area-inset-bottom, 0px)'
const PAGE_BOTTOM = { bottom: `calc(${PAGE_BOTTOM_EXPR})` }
const MASCOT_BOTTOM = `calc(${PAGE_BOTTOM_EXPR} + 2.5rem - 3px)`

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
