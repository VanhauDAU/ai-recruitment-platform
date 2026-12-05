import { Suspense, useCallback } from 'react'
import { useInViewOnce } from '../model/use-in-view-once'
import { SkeletonBlock } from '@/shared/ui/core'

const MOUNT_MARGIN = '600px 0px'
const REVEAL_MARGIN = '0px 0px -12% 0px'

export default function HomeSection({ children, reserve = 0, eager = false, className = '' }) {
  const [nearRef, near] = useInViewOnce(0, MOUNT_MARGIN)
  const [viewRef, inView] = useInViewOnce(0, REVEAL_MARGIN)
  const setRef = useCallback((node) => {
    nearRef.current = node
    viewRef.current = node
  }, [nearRef, viewRef])
  const mounted = eager || near

  return (
    <div
      ref={setRef}
      className={`home-reveal${inView ? ' is-revealed' : ''} ${className}`}
      style={mounted ? undefined : { minHeight: reserve }}
    >
      {mounted && (
        <Suspense fallback={<SectionSkeleton height={reserve} />}>{children}</Suspense>
      )}
    </div>
  )
}

function SectionSkeleton({ height }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8" style={{ minHeight: height }} aria-hidden="true">
      <SkeletonBlock rows={6} />
    </div>
  )
}
