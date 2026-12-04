import { useMutation } from '@tanstack/react-query'
import { lazy, Suspense, useState } from 'react'
import { endInterview } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import ConfirmActionModal from '@/shared/ui/confirm-action/ConfirmActionModal'
import { Button } from '@/shared/ui/core'
import { useRefreshRound } from '../model/use-round-reviews'
import { RoundReviewDialog } from './lazy-dialogs'

const RoundReviewsDialog = lazy(() => import('./RoundReviewsDialog'))

/**
 * Nút đánh giá của một vòng theo cờ `actions` server trả: "Kết thúc & đánh giá" khi
 * buổi đang diễn ra, "Đánh giá"/"Sửa đánh giá" từ giờ bắt đầu (chấm ngay trong buổi),
 * "Mời đánh giá" cho người tổ chức. Trả về các nút rời để đặt chung hàng với thao tác lịch hẹn.
 * `autoReview` mở phiếu ngay (đến từ thông báo "mời bạn đánh giá").
 * `renderInvite(onClose, onSent)`: hộp thoại "Mời đánh giá" chung của hồ sơ (chọn sẵn vòng
 * này), do nơi dùng ghép vào vì nó thuộc feature khác; không truyền thì ẩn nút. Mời xong cho
 * vòng này thì mở luôn chi tiết đánh giá của vòng.
 */
export default function RoundReviewActions({ interview, roundLabel, candidateName = '', autoReview = false, renderInvite }) {
  const actions = interview.actions || {}
  const refresh = useRefreshRound(interview)
  const [dialog, setDialog] = useState(autoReview && actions.review ? 'review' : null)
  const [ending, setEnding] = useState(false)
  const end = useMutation({
    mutationFn: () => endInterview(interview.public_id),
    onSuccess: () => {
      refresh()
      setEnding(false)
      toast.success(m.interview_ended())
      setDialog('review')
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
  })
  const close = () => setDialog(null)
  const canInvite = actions.invite_reviewers && Boolean(renderInvite)
  if (!actions.end && !actions.review && !canInvite) return null

  return (
    <>
      {actions.end && <Button variant="link" onClick={() => setEnding(true)}>{m.interview_end()}</Button>}
      {actions.review && (
        <Button variant="link" onClick={() => setDialog('review')}>
          {interview.reviews?.mine ? m.interview_review_edit() : m.interview_review_mine()}
        </Button>
      )}
      {canInvite && <Button variant="ghost" onClick={() => setDialog('invite')}>{m.interview_invite_reviewers()}</Button>}
      <ConfirmActionModal
        open={ending}
        title={m.interview_end_title()}
        description={m.interview_end_text({ name: candidateName })}
        cancelText={m.interview_close()}
        confirmText={m.interview_end()}
        confirmLoading={end.isPending}
        onCancel={() => setEnding(false)}
        onConfirm={() => end.mutate()}
      />
      <Suspense fallback={null}>
        {dialog === 'review' && <RoundReviewDialog interview={interview} roundLabel={roundLabel} onClose={close} />}
        {dialog === 'invite' && renderInvite(close, (stage) => setDialog(stage === interview.public_id ? 'details' : null))}
        {dialog === 'details' && <RoundReviewsDialog interview={interview} roundLabel={roundLabel} onClose={close} />}
      </Suspense>
    </>
  )
}
