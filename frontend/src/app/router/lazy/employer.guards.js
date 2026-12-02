/* oxlint-disable react/only-export-components -- Lazy route registry exports component values. */
import { lazy } from 'react'

// Guard theo năng lực NTD kéo theo API hồ sơ NTD và màn chặn; tải lười để bundle đầu của
// trang ứng viên không mang chúng.
export const CandidateDataGuard = lazy(() => import('../guards/CandidateDataGuard'))
export const JobWorkspaceGuard = lazy(() => import('../guards/JobWorkspaceGuard'))
