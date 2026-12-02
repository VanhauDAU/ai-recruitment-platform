import { lazy } from 'react'

/** The interview form, loaded on first open. */
const LazyScheduleInterviewModal = lazy(() => import('./ScheduleInterviewModal'))

export default LazyScheduleInterviewModal
