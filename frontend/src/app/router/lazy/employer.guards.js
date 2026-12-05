/* oxlint-disable react/only-export-components -- Lazy route registry exports component values. */
import { lazy } from 'react'

export const CandidateDataGuard = lazy(() => import('../guards/CandidateDataGuard'))
export const JobWorkspaceGuard = lazy(() => import('../guards/JobWorkspaceGuard'))
