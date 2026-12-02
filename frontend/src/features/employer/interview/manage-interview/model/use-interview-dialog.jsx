import { Suspense, useCallback, useState } from 'react'
import ScheduleInterviewModal from '../ui/LazyScheduleInterviewModal'

/**
 * Opens the interview form from anywhere with one call:
 * `open({ target, mode, previous, candidateName, jobTitle, roundNumber, onStatusOnly, onDone })`.
 * Render `dialog` once in the owner; the form code loads on first open.
 */
export default function useInterviewDialog() {
  const [props, setProps] = useState(null)
  const open = useCallback((next) => setProps(next), [])
  const close = useCallback(() => setProps(null), [])
  const dialog = props
    ? <Suspense fallback={null}><ScheduleInterviewModal {...props} onClose={close} /></Suspense>
    : null
  return { open, close, dialog }
}
