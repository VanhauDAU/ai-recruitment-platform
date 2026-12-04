import { Suspense, useState } from 'react'
import { remindApplicationReviewLink, ReviewBoard, revokeApplicationReviewLink } from '@/entities/application/application'
import { deleteProxyInterviewReview, remindInterviewReviewer } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, Dialog, SkeletonText } from '@/shared/ui/core'
import { useRefreshRound, useRoundReviews } from '../model/use-round-reviews'
import { RoundReviewDialog } from './lazy-dialogs'

/**
 * Chi tiết đánh giá một vòng (mở từ dòng tóm tắt): khối điểm và phân bố đề xuất, rồi hai
 * mục Phiếu / Người chấm. Người PV chỉ thấy phiếu người khác sau khi gửi phiếu của mình;
 * người tổ chức sao chép, nhắc, thu hồi link và nhập đánh giá thay.
 */
export default function RoundReviewsDialog({ interview, roundLabel, onClose }) {
  const query = useRoundReviews(interview.public_id)
  const refresh = useRefreshRound(interview)
  const [proxy, setProxy] = useState(null)
  const [reminding, setReminding] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const board = query.data
  const organizer = Boolean(board?.actions.manage)

  async function remind(target) {
    const key = target.member || target.link
    setReminding(key)
    try {
      if (target.member) await remindInterviewReviewer(interview.public_id, target.member)
      else await remindApplicationReviewLink(interview.application_public_id, target.link)
      toast.success(m.interview_reviews_reminded())
      refresh()
      return true
    } catch (error) {
      toast.error(getApiErrorMessage(error, m.interview_reviews_remind_failed()))
      return false
    } finally {
      setReminding(null)
    }
  }

  function revoke(link) {
    requestConfirmation({
      title: m.employer_workspace_share_revoke_title(),
      description: m.employer_workspace_share_revoke_description({ name: link.reviewer_name }),
      confirmText: m.employer_workspace_share_revoke(),
      danger: true,
      onConfirmError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
      onConfirm: async () => {
        await revokeApplicationReviewLink(interview.application_public_id, link.public_id)
        refresh()
      },
    })
  }

  function removeProxy(review) {
    requestConfirmation({
      title: m.interview_review_delete_title(),
      description: m.interview_review_delete_text({ name: review.reviewer_name }),
      confirmText: m.interview_review_delete(),
      danger: true,
      onConfirmError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
      onConfirm: async () => {
        await deleteProxyInterviewReview(interview.public_id, review.id)
        refresh()
      },
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      className="rr-dialog"
      title={m.interview_reviews_dialog_title({ round: roundLabel })}
      description={interview.candidate?.name || undefined}
      footer={board?.actions.proxy_review && <Button onClick={() => setProxy({})}>{m.interview_review_proxy()}</Button>}
    >
      {query.isPending && <SkeletonText lines={4} />}
      {query.isError && <p className="m-0 text-sm text-danger">{m.interview_reviews_load_failed()}</p>}
      {board && (
        <ReviewBoard
          board={board}
          organizer={organizer}
          onRemind={remind}
          remindingKey={reminding}
          onRevoke={revoke}
          onEditProxy={board.actions.proxy_review ? setProxy : undefined}
          onDeleteProxy={removeProxy}
        />
      )}
      <Suspense fallback={null}>
        {proxy && <RoundReviewDialog interview={interview} roundLabel={roundLabel} proxy={proxy} onClose={() => setProxy(null)} />}
      </Suspense>
      {confirmationModal}
    </Dialog>
  )
}
