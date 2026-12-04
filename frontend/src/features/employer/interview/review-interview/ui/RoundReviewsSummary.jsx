import { lazy, Suspense, useState } from 'react'
import { ReviewStageCard } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { useRoundReviews } from '../model/use-round-reviews'

const RoundReviewsDialog = lazy(() => import('./RoundReviewsDialog'))

/**
 * Thẻ đánh giá của một vòng: tiến độ, điểm trung bình và đề xuất thành ba ô có nhãn;
 * "Xem chi tiết" mở popup phiếu, người chấm, nhắc và link. `detailsOpen` + `onDetailsChange`:
 * nơi dùng giữ trạng thái popup (mở từ thông báo hoặc sau khi mời); không truyền thì thẻ tự giữ.
 */
export default function RoundReviewsSummary({ interview, roundLabel, title = m.interview_reviews_title(), meta, detailsOpen, onDetailsChange }) {
  const [ownOpen, setOwnOpen] = useState(false)
  const open = onDetailsChange ? Boolean(detailsOpen) : ownOpen
  const setOpen = onDetailsChange || setOwnOpen
  const query = useRoundReviews(interview.public_id)

  return (
    <ReviewStageCard
      title={title}
      meta={meta}
      board={query.data}
      loading={query.isPending}
      error={query.isError}
      onDetails={() => setOpen(true)}
    >
      <Suspense fallback={null}>
        {open && <RoundReviewsDialog interview={interview} roundLabel={roundLabel} onClose={() => setOpen(false)} />}
      </Suspense>
    </ReviewStageCard>
  )
}
