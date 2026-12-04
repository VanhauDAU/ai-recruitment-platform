import { Share2Icon } from 'lucide-react'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ReviewStageHeader, ReviewStats } from '@/entities/application/application'
import { interviewRoundLabel } from '@/entities/messaging/interview'
import { PrivateNoteField, ScreeningReviewRow, useApplicationReviews } from '@/features/employer/candidate/assess-application'
import { InviteReviewDialog } from '@/features/employer/candidate/share-application-review'
import { RoundReviewsSummary } from '@/features/employer/interview/review-interview'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Alert, Button, SkeletonText } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { isReviewStage, useApplicationInterviews } from '../model/interview-rounds'

/**
 * Tab "Đánh giá" (gộp Bình luận và Đánh giá phỏng vấn, ADR-0043), rộng hết khung: tổng hợp
 * mọi phiếu, rồi bảng các chặng (Sàng lọc hồ sơ, các vòng mới nhất trước) — mỗi chặng một
 * hàng có "Xem chi tiết"; ghi chú riêng tự lưu ở khung bên phải (dưới cùng khi hẹp).
 * `?stage=screening|<mã vòng>` (thông báo có đánh giá mới, hoặc vừa mời xong) mở chi tiết chặng đó.
 */
export default function ApplicationReviewsTab({ application, candidateName }) {
  const publicId = application.public_id
  const query = useApplicationReviews(publicId)
  const { rounds } = useApplicationInterviews(publicId)
  const [inviting, setInviting] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const stage = searchParams.get('stage') || ''
  const showStage = (next) => setSearchParams((params) => {
    const nextParams = new URLSearchParams(params)
    if (next) nextParams.set('stage', next)
    else nextParams.delete('stage')
    return nextParams
  }, { replace: true })
  const screening = query.data?.screening
  const invited = new Set(query.data?.invited_rounds)
  const reviewedRounds = rounds
    .map((interview, index) => ({ interview, label: interviewRoundLabel(interview, index + 1) }))
    .filter(({ interview }) => isReviewStage(interview, invited))
    .reverse()

  return (
    <div className="rs-layout">
      <div className="rs-layout__grid">
        <Panel
          title={m.employer_workspace_app_tab_reviews()}
          actions={screening?.actions?.invite_reviewers && (
            <Button size="sm" variant="primary" icon={<Share2Icon aria-hidden />} onClick={() => setInviting(true)}>{m.employer_workspace_share_invite()}</Button>
          )}
          bodyClassName="flex flex-col gap-4"
        >
          {query.isPending && <SkeletonText lines={3} />}
          {query.isError && (
            <Alert tone="danger" title={m.interview_reviews_load_failed()} action={<Button size="sm" onClick={() => query.refetch()}>{m.interview_retry()}</Button>} />
          )}
          {query.data && (
            <>
              {query.data.summary?.total > 0 && (
                <div className="rs-overall">
                  <ReviewStats summary={query.data.summary} />
                </div>
              )}
              <div className="rs-stages">
                <ReviewStageHeader />
                <ScreeningReviewRow
                  publicId={publicId}
                  candidateName={candidateName}
                  screening={screening}
                  detailsOpen={stage === 'screening'}
                  onDetailsChange={(open) => showStage(open ? 'screening' : '')}
                />
                {reviewedRounds.map(({ interview, label }) => (
                  <RoundReviewsSummary
                    key={interview.public_id}
                    interview={interview}
                    roundLabel={label}
                    title={label}
                    meta={formatDateTime(interview.starts_at)}
                    detailsOpen={stage === interview.public_id}
                    onDetailsChange={(open) => showStage(open ? interview.public_id : '')}
                  />
                ))}
              </div>
            </>
          )}
        </Panel>
        <Panel title={m.review_note_label()} description={m.review_note_hint()}>
          <PrivateNoteField key={publicId} application={application} />
        </Panel>
      </div>
      <Suspense fallback={null}>
        {inviting && (
          <InviteReviewDialog
            publicId={publicId}
            candidateName={candidateName}
            jobTitle={application.job_title || application.job?.title || ''}
            onSent={(next) => {
              setInviting(false)
              showStage(next)
            }}
            onClose={() => setInviting(false)}
          />
        )}
      </Suspense>
    </div>
  )
}
