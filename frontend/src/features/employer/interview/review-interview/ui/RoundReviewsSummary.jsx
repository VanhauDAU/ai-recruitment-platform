import { StarIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { REVIEW_RECOMMENDATIONS } from '@/entities/application/application'
import { reviewProgress } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Button, Skeleton } from '@/shared/ui/core'
import { useRoundReviews } from '../model/use-round-reviews'

const RoundReviewsDialog = lazy(() => import('./RoundReviewsDialog'))

/**
 * Một dòng tóm tắt đánh giá dưới thẻ vòng: tiến độ, số phiếu theo đề xuất (chỉ mức có
 * phiếu), điểm trung bình. "Xem chi tiết" mở popup phiếu, người chấm, nhắc và link.
 */
export default function RoundReviewsSummary({ interview, roundLabel }) {
  const [open, setOpen] = useState(false)
  const query = useRoundReviews(interview.public_id)
  const board = query.data
  const { done, total } = reviewProgress(board)
  const summary = board?.summary

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-[13px]">
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <strong className="font-semibold">{m.interview_reviews_title()}</strong>
        {query.isPending && <Skeleton width={112} />}
        {query.isError && <span className="text-danger">{m.interview_reviews_load_failed()}</span>}
        {board && <span className="text-fg-subtle">{m.interview_reviews_progress({ done, total })}</span>}
        {REVIEW_RECOMMENDATIONS.filter((item) => summary?.by_recommendation?.[item.value]).map((item) => (
          <Badge key={item.value} tone={item.tone}>{item.label} {summary.by_recommendation[item.value]}</Badge>
        ))}
        {summary?.average_rating && (
          <span className="inline-flex items-center gap-0.5 text-fg-muted">
            <StarIcon aria-hidden className="size-3.5 fill-current text-warning" />
            {formatNumber(summary.average_rating)}
          </span>
        )}
        {board?.hidden_count > 0 && <span className="text-fg-subtle">{m.interview_reviews_hidden_short({ count: board.hidden_count })}</span>}
      </span>
      <Button size="sm" variant="link" disabled={!board} onClick={() => setOpen(true)}>{m.interview_reviews_details()}</Button>
      <Suspense fallback={null}>
        {open && <RoundReviewsDialog interview={interview} roundLabel={roundLabel} onClose={() => setOpen(false)} />}
      </Suspense>
    </div>
  )
}
