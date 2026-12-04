import { useMutation } from '@tanstack/react-query'
import { Suspense, useState } from 'react'
import { ReviewCard, ReviewSummary, revokeApplicationReviewLink } from '@/entities/application/application'
import { deleteProxyInterviewReview, remindInterviewReviewer, reviewProgress } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Badge, Button, Dialog, SkeletonText } from '@/shared/ui/core'
import { useRefreshRound, useRoundReviews } from '../model/use-round-reviews'
import { RoundReviewDialog } from './lazy-dialogs'

const ACCESS_LABELS = {
  organizer: m.interview_access_organizer,
  interviewer: m.interview_access_interviewer,
  evaluator: m.interview_access_evaluator,
}
const SOURCE_LABELS = { proxy: m.interview_review_proxy_by, link: m.interview_review_via_link }

/** Một người chấm (thành viên hoặc link ngoài) với trạng thái và nút "Nhắc". */
function Reviewer({ name, role, reviewed, onRemind, reminding, extra }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-[13px]">
      <span className="min-w-0">
        <strong className="font-medium">{name}</strong>
        <span className="text-fg-subtle"> · {role}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <Badge tone={reviewed ? 'success' : 'neutral'}>{reviewed ? m.interview_reviews_done() : m.interview_reviews_pending()}</Badge>
        {onRemind && <Button size="sm" variant="ghost" loading={reminding} onClick={onRemind}>{m.interview_reviews_remind()}</Button>}
        {extra}
      </span>
    </li>
  )
}

/**
 * Chi tiết đánh giá một vòng (mở từ dòng tóm tắt): tóm tắt đề xuất, các phiếu (người PV
 * chỉ thấy phiếu người khác sau khi gửi phiếu của mình), người chấm kèm nút Nhắc, link
 * ngoài (thu hồi) và "Nhập đánh giá thay" cho người tổ chức.
 */
export default function RoundReviewsDialog({ interview, roundLabel, onClose }) {
  const query = useRoundReviews(interview.public_id)
  const refresh = useRefreshRound(interview)
  const [proxy, setProxy] = useState(null)
  const [reminded, setReminded] = useState(() => new Set())
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const remind = useMutation({
    mutationFn: (target) => remindInterviewReviewer(interview.public_id, target),
    onSuccess: (_data, target) => {
      setReminded((current) => new Set(current).add(target.member || target.link))
      toast.success(m.interview_reviews_reminded())
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.interview_reviews_remind_failed())),
  })

  const board = query.data
  const organizer = Boolean(board?.actions.proxy_review)
  const links = (board?.links || []).filter((link) => link.status === 'active' || link.has_review)
  const { done, total } = reviewProgress(board)
  const remindButton = (target, key) => (organizer && !reminded.has(key)
    ? () => remind.mutate(target)
    : null)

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
      size="lg"
      onClose={onClose}
      title={`${m.interview_reviews_title()} · ${roundLabel}`}
      description={board ? m.interview_reviews_progress({ done, total }) : undefined}
      footer={organizer && <Button onClick={() => setProxy({})}>{m.interview_review_proxy()}</Button>}
    >
      {query.isPending && <SkeletonText lines={3} />}
      {query.isError && <p className="m-0 text-sm text-danger">{m.interview_reviews_load_failed()}</p>}
      {board && (
        <div className="flex flex-col gap-3">
          <ReviewSummary summary={board.summary} />
          {board.hidden_count > 0 && <p className="m-0 text-xs text-fg-subtle">{m.interview_reviews_hidden({ count: board.hidden_count })}</p>}
          {board.results.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {board.results.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  meta={SOURCE_LABELS[review.source]?.()}
                  actions={organizer && review.source === 'proxy' && (
                    <span className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setProxy(review)}>{m.interview_edit()}</Button>
                      <Button size="sm" variant="ghost" danger onClick={() => removeProxy(review)}>{m.interview_review_delete()}</Button>
                    </span>
                  )}
                />
              ))}
            </ul>
          )}
          {!board.results.length && !board.hidden_count && <p className="m-0 text-xs text-fg-subtle">{m.interview_reviews_empty()}</p>}
          {total > 0 && (
            <div>
              <p className="m-0 text-xs font-semibold text-fg-muted">{m.interview_reviews_people()}</p>
              <ul className="m-0 list-none divide-y divide-line p-0">
                {board.members.map((member) => (
                  <Reviewer
                    key={member.public_id}
                    name={member.name}
                    role={ACCESS_LABELS[member.access]?.() || member.access}
                    reviewed={member.reviewed}
                    reminding={remind.isPending && remind.variables?.member === member.public_id}
                    onRemind={!member.reviewed && !member.is_me ? remindButton({ member: member.public_id }, member.public_id) : null}
                  />
                ))}
                {links.map((link) => (
                  <Reviewer
                    key={link.public_id}
                    name={link.reviewer_name}
                    role={link.email || m.interview_review_via_link()}
                    reviewed={link.has_review}
                    reminding={remind.isPending && remind.variables?.link === link.public_id}
                    onRemind={!link.has_review && link.email ? remindButton({ link: link.public_id }, link.public_id) : null}
                    extra={organizer && link.status === 'active' && (
                      <Button size="sm" variant="ghost" danger onClick={() => revoke(link)}>{m.employer_workspace_share_revoke()}</Button>
                    )}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <Suspense fallback={null}>
        {proxy && <RoundReviewDialog interview={interview} roundLabel={roundLabel} proxy={proxy} onClose={() => setProxy(null)} />}
      </Suspense>
      {confirmationModal}
    </Dialog>
  )
}
