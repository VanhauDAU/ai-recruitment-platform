import { ChevronRightIcon, StarIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Button, Skeleton } from '@/shared/ui/core'
import { REVIEW_RECOMMENDATIONS } from '../lib/application-status'
import { reviewBoardProgress } from '../lib/review-board'
import './review-stage.css'

/**
 * Ba ô số liệu có nhãn: tiến độ (hoặc tổng số phiếu khi không có `progress`), điểm trung
 * bình, phân bố đề xuất. Màu chỉ ở chấm nhỏ của đề xuất; phần còn lại trung tính.
 */
export function ReviewStats({ summary, progress }) {
  const counted = REVIEW_RECOMMENDATIONS.filter((item) => summary?.by_recommendation?.[item.value])
  return (
    <dl className="rs-stats">
      <div>
        <dt>{progress ? m.review_stat_progress() : m.review_stat_total()}</dt>
        <dd>
          {progress ? m.review_stat_people(progress) : summary?.total || 0}
          {progress?.total > 0 && (
            <span className="rs-meter" aria-hidden><span style={{ width: `${(progress.done / progress.total) * 100}%` }} /></span>
          )}
        </dd>
      </div>
      <div>
        <dt>{m.review_stat_average()}</dt>
        <dd className="rs-score">
          <StarIcon aria-hidden />
          {summary?.average_rating ? formatNumber(summary.average_rating) : '—'}
        </dd>
      </div>
      <div>
        <dt>{m.review_stat_recommendation()}</dt>
        <dd className="rs-tags">
          {counted.length
            ? counted.map((item) => (
              <span key={item.value} className="rs-chip" data-tone={item.tone}>{item.label} · {summary.by_recommendation[item.value]}</span>
            ))
            : <span className="rs-muted">{m.review_stat_none()}</span>}
        </dd>
      </div>
    </dl>
  )
}

/** Hàng tiêu đề cột cho danh sách thẻ chặng (chỉ hiện khi khung đủ rộng để xếp thành bảng). */
export function ReviewStageHeader() {
  return (
    <div className="rs-head" aria-hidden>
      <span>{m.review_stat_stage()}</span>
      <span>{m.review_stat_progress()}</span>
      <span>{m.review_stat_average()}</span>
      <span>{m.review_stat_recommendation()}</span>
      <span />
    </div>
  )
}

/**
 * Một chặng đánh giá (Sàng lọc hồ sơ hoặc một vòng): tên + thời điểm, ba ô số liệu và
 * "Xem chi tiết". Đặt trong `.rs-stages`: khung rộng thì thành một hàng bảng (cùng
 * `ReviewStageHeader`), khung hẹp thì xếp dọc kèm nhãn. `children` chiếm trọn hàng dưới.
 */
export default function ReviewStageCard({ title, meta, board, loading, error, onDetails, children }) {
  return (
    <section className="rs-card">
      <div className="rs-card__title">
        <h4>{title}</h4>
        {meta && <p>{meta}</p>}
      </div>
      {loading && <Skeleton height={36} className="rs-card__full" />}
      {error && <p className="rs-error rs-card__full">{m.interview_reviews_load_failed()}</p>}
      {board && <ReviewStats summary={board.summary} progress={reviewBoardProgress(board)} />}
      {onDetails && (
        <Button size="sm" variant="ghost" className="rs-card__more" disabled={!board} onClick={onDetails}>
          {m.interview_reviews_details()} <ChevronRightIcon aria-hidden className="size-4" />
        </Button>
      )}
      {board?.hidden_count > 0 && <p className="rs-muted rs-card__full">{m.interview_reviews_hidden_short({ count: board.hidden_count })}</p>}
      {children}
    </section>
  )
}
