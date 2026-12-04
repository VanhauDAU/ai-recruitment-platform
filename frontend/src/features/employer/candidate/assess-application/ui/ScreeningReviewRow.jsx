import { StarIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { REVIEW_RECOMMENDATIONS, ReviewStageCard, saveMyScreeningReview, ScorecardDialog } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { Button } from '@/shared/ui/core'
import { useRefreshReviews } from '../model/use-application-reviews'

const ScreeningReviewsDialog = lazy(() => import('./ScreeningReviewsDialog'))
const TONES = Object.fromEntries(REVIEW_RECOMMENDATIONS.map((item) => [item.value, item.tone]))

/**
 * Thẻ "Sàng lọc hồ sơ" của tab Đánh giá: số liệu của mọi phiếu sàng lọc, rồi một dải riêng
 * cho phiếu của người phụ trách (chấm / sửa ngay). `screening` là khối cùng tên của API phiếu.
 * Popup chi tiết do nơi dùng giữ (`detailsOpen`, `onDetailsChange`) để mở được từ thông báo
 * hoặc ngay sau khi mời đánh giá.
 */
export default function ScreeningReviewRow({ publicId, candidateName, screening, detailsOpen = false, onDetailsChange }) {
  const [scoring, setScoring] = useState(false)
  const refresh = useRefreshReviews(publicId)
  const mine = screening.mine

  return (
    <ReviewStageCard
      title={m.review_screening()}
      meta={m.review_screening_meta()}
      board={screening}
      onDetails={() => onDetailsChange(true)}
    >
      {screening.actions?.review && (
        <div className="rs-mine">
          <span className="rs-mine__value">
            <strong>{m.review_mine_row()}</strong>
            {mine
              ? (
                <>
                  <span className="rs-chip" data-tone={TONES[mine.recommendation]}>{mine.recommendation_label}</span>
                  {mine.rating && (
                    <span className="inline-flex items-center gap-0.5 text-fg-muted">
                      <StarIcon aria-hidden className="size-3.5 fill-current text-warning" />{mine.rating}
                    </span>
                  )}
                </>
              )
              : <span className="text-fg-subtle">{m.review_mine_not_yet()}</span>}
          </span>
          <Button size="sm" variant={mine ? 'default' : 'primary'} onClick={() => setScoring(true)}>
            {mine ? m.interview_review_edit() : m.review_mine_add()}
          </Button>
        </div>
      )}
      {scoring && (
        <ScorecardDialog
          title={m.review_mine_title()}
          description={m.review_mine_hint()}
          initial={mine}
          save={(payload) => saveMyScreeningReview(publicId, payload)}
          onSaved={refresh}
          onClose={() => setScoring(false)}
        />
      )}
      <Suspense fallback={null}>
        {detailsOpen && (
          <ScreeningReviewsDialog publicId={publicId} candidateName={candidateName} screening={screening} onClose={() => onDetailsChange(false)} />
        )}
      </Suspense>
    </ReviewStageCard>
  )
}
