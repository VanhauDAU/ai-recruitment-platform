import { ScorecardDialog } from '@/entities/application/application'
import { saveMyInterviewReview, saveProxyInterviewReview } from '@/entities/messaging/interview'
import { m } from '@/shared/config/i18n'
import { useRefreshRound, useRoundReviews } from '../model/use-round-reviews'

/**
 * Phiếu chấm một vòng: của chính người mở (`proxy` rỗng) hoặc HR nhập thay
 * (`proxy` là `{}` khi thêm mới, là phiếu cũ khi sửa).
 */
export default function RoundReviewDialog({ interview, roundLabel, proxy = null, onClose }) {
  const board = useRoundReviews(interview.public_id, { enabled: !proxy })
  const refresh = useRefreshRound(interview)
  return (
    <ScorecardDialog
      title={proxy ? m.interview_review_proxy_title({ round: roundLabel }) : m.interview_review_title({ round: roundLabel })}
      description={proxy ? m.interview_review_proxy_hint() : m.interview_review_description()}
      proxy={proxy}
      initial={board.data?.mine}
      loading={!proxy && board.isPending}
      save={(payload) => (proxy
        ? saveProxyInterviewReview(interview.public_id, payload, proxy.id)
        : saveMyInterviewReview(interview.public_id, payload))}
      onSaved={refresh}
      onClose={onClose}
    />
  )
}
