import { useQuery } from '@tanstack/react-query'
import { applicationKeys, getApplicationReviews, ReviewCard, ReviewSummary } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { CountBadge, EmptyState, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'

/** Nguồn của phiếu: vòng phỏng vấn, HR nhập thay. */
function reviewSource(review) {
  const round = review.round_name || (review.interview ? m.interview_title() : '')
  return [round, review.source === 'proxy' ? m.interview_review_proxy_by() : ''].filter(Boolean).join(' · ')
}

/** Mọi phiếu chấm của hồ sơ: qua link chia sẻ, theo từng vòng phỏng vấn, HR nhập thay. */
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
          <ReviewSummary summary={summary} />
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {query.data.results.map((review) => (
              <ReviewCard key={review.id} review={review} meta={reviewSource(review)} />
            ))}
          </ul>
        </>
      )}
    </Panel>
  )
}
