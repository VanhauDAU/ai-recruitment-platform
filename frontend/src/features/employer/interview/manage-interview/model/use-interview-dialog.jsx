import { Suspense, useCallback, useState } from 'react'
import ScheduleInterviewModal from '../ui/LazyScheduleInterviewModal'

export default function useInterviewDialog() {
  const [props, setProps] = useState(null)
  const open = useCallback((next) => setProps(next), [])
  const close = useCallback(() => setProps(null), [])
  const dialog = props
    ? <Suspense fallback={null}><ScheduleInterviewModal {...props} onClose={close} /></Suspense>
    : null
  return { open, close, dialog }
}
