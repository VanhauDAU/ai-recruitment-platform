import { useState } from 'react'
import {
  deleteProxyScreeningReview,
  remindApplicationReviewLink,
  ReviewBoard,
  revokeApplicationReviewLink,
  saveProxyScreeningReview,
  ScorecardDialog,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Button, Dialog } from '@/shared/ui/core'
import { useRefreshReviews } from '../model/use-application-reviews'

/** Chi tiết mục Sàng lọc: phiếu, người chấm (người phụ trách + link), nhắc, thu hồi, nhập thay. */
export default function ScreeningReviewsDialog({ publicId, candidateName, screening, onClose }) {
  const refresh = useRefreshReviews(publicId)
  const [proxy, setProxy] = useState(null)
  const [reminding, setReminding] = useState(null)
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const organizer = Boolean(screening.actions?.manage)

  async function remind(target) {
    if (!target.link) return false
    setReminding(target.link)
    try {
      await remindApplicationReviewLink(publicId, target.link)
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

  function confirm({ title, description, confirmText, action }) {
    requestConfirmation({
      title,
      description,
      confirmText,
      danger: true,
      onConfirmError: (error) => toast.error(getApiErrorMessage(error, m.interview_update_failed())),
      onConfirm: async () => {
        await action()
        refresh()
      },
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      className="rr-dialog"
      title={m.review_screening_dialog_title()}
      description={candidateName || undefined}
      footer={screening.actions?.proxy_review && <Button onClick={() => setProxy({})}>{m.interview_review_proxy()}</Button>}
    >
      <ReviewBoard
        board={screening}
        organizer={organizer}
        onRemind={remind}
        remindingKey={reminding}
        onRevoke={(link) => confirm({
          title: m.employer_workspace_share_revoke_title(),
          description: m.employer_workspace_share_revoke_description({ name: link.reviewer_name }),
          confirmText: m.employer_workspace_share_revoke(),
          action: () => revokeApplicationReviewLink(publicId, link.public_id),
        })}
        onEditProxy={screening.actions?.proxy_review ? setProxy : undefined}
        onDeleteProxy={(review) => confirm({
          title: m.interview_review_delete_title(),
          description: m.interview_review_delete_text({ name: review.reviewer_name }),
          confirmText: m.interview_review_delete(),
          action: () => deleteProxyScreeningReview(publicId, review.id),
        })}
      />
      {proxy && (
        <ScorecardDialog
          title={m.interview_review_proxy_title({ round: m.review_screening() })}
          description={m.interview_review_proxy_hint()}
          proxy={proxy}
          save={(payload) => saveProxyScreeningReview(publicId, payload, proxy.id)}
          onSaved={refresh}
          onClose={() => setProxy(null)}
        />
      )}
      {confirmationModal}
    </Dialog>
  )
}
