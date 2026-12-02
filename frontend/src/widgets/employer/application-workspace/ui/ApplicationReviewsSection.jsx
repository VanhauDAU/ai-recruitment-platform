import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getApplicationReviews, REVIEW_RECOMMENDATIONS } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Badge, CountBadge, EmptyState, Rating, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

const TONES = Object.fromEntries(REVIEW_RECOMMENDATIONS.map((item) => [item.value, item.tone]))

/** Phiếu chấm của người được mời đánh giá (qua link chia sẻ). */
export default function ApplicationReviewsSection({ publicId }) {
  const query = useQuery({
    queryKey: applicationKeys.reviews(publicId),
    queryFn: () => getApplicationReviews(publicId),
  })
  const summary = query.data?.summary

  return (
    <Panel
      title={(
        <span className="inline-flex items-center gap-2">
          {m.employer_workspace_app_reviews_from_others()}
          <CountBadge count={summary?.total} muted />
        </span>
      )}
      bodyClassName="flex flex-col gap-3"
    >
      {query.isPending && <SkeletonText lines={2} />}
      {!query.isPending && !summary?.total && <EmptyState compact title={m.employer_workspace_app_reviews_empty()} />}
      {summary?.total > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            {REVIEW_RECOMMENDATIONS.map((item) => (
              <Badge key={item.value} tone={item.tone}>{item.label}: {summary.by_recommendation[item.value] || 0}</Badge>
            ))}
            {summary.average_rating && (
              <span className="text-xs text-fg-subtle">{m.employer_workspace_app_average_score({ score: summary.average_rating })}</span>
            )}
          </div>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {query.data.results.map((review) => (
              <li key={`${review.reviewer_name}-${review.submitted_at}`} className="rounded-lg bg-subtle p-3 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <strong className="truncate">{review.reviewer_name}</strong>
                  <Badge tone={TONES[review.recommendation] || 'neutral'}>{review.recommendation_label}</Badge>
                </div>
                {review.rating && <Rating readOnly value={review.rating} />}
                {review.strengths && <p className="m-0 mt-1 text-fg-muted"><strong>{m.employer_workspace_app_strengths()}</strong> {review.strengths}</p>}
                {review.concerns && <p className="m-0 mt-1 text-fg-muted"><strong>{m.employer_workspace_app_concerns()}</strong> {review.concerns}</p>}
                <p className="m-0 mt-1 text-[11px] text-fg-faint">{formatDateTime(review.updated_at)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}
