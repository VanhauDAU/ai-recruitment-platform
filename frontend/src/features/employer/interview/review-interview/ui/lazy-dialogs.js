import { lazy } from 'react'

// Hộp thoại chỉ tải khi mở lần đầu: thẻ vòng nằm ở drawer, lịch và thẻ chat.
export const RoundReviewDialog = lazy(() => import('./RoundReviewDialog'))
export const InviteReviewersDialog = lazy(() => import('./InviteReviewersDialog'))
