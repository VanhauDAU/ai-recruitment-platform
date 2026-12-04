import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, Rating } from '@/shared/ui/core'
import { REVIEW_RECOMMENDATIONS } from '../lib/application-status'

const TONES = Object.fromEntries(REVIEW_RECOMMENDATIONS.map((item) => [item.value, item.tone]))

/** Đếm theo đề xuất và điểm trung bình (`summary` của API đánh giá). */
export function ReviewSummary({ summary }) {
  if (!summary?.total) return null
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {REVIEW_RECOMMENDATIONS.map((item) => (
        <Badge key={item.value} tone={item.tone}>{item.label}: {summary.by_recommendation[item.value] || 0}</Badge>
      ))}
      {summary.average_rating && (
        <span className="text-xs text-fg-subtle">{m.employer_workspace_app_average_score({ score: summary.average_rating })}</span>
      )}
    </div>
  )
}

/** Một phiếu chấm; `meta` là dòng nguồn (vòng, HR nhập thay…), `actions` nút sửa/xóa. */
export default function ReviewCard({ review, meta, actions }) {
  return (
    <li className="rounded-lg bg-subtle p-3 text-[13px]">
      <div className="flex items-center justify-between gap-2">
        <strong className="truncate">{review.reviewer_name}</strong>
        <Badge tone={TONES[review.recommendation] || 'neutral'}>{review.recommendation_label}</Badge>
      </div>
      {review.rating && <Rating readOnly value={review.rating} />}
      {review.strengths && <p className="m-0 mt-1 text-fg-muted"><strong>{m.employer_workspace_app_strengths()}</strong> {review.strengths}</p>}
      {review.concerns && <p className="m-0 mt-1 text-fg-muted"><strong>{m.employer_workspace_app_concerns()}</strong> {review.concerns}</p>}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-[11px] text-fg-faint">{meta ? `${meta} · ` : ''}{formatDateTime(review.updated_at)}</p>
        {actions}
      </div>
    </li>
  )
}
