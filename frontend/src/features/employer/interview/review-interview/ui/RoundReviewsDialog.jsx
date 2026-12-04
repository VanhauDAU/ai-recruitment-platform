import { useMutation } from '@tanstack/react-query'
import { StarIcon } from 'lucide-react'
import { Suspense, useState } from 'react'
import { REVIEW_RECOMMENDATIONS, revokeApplicationReviewLink } from '@/entities/application/application'
import { deleteProxyInterviewReview, remindInterviewReviewer, reviewProgress } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Badge, Button, Dialog, Rating, Segmented, SkeletonText } from '@/shared/ui/core'
import { useRefreshRound, useRoundReviews } from '../model/use-round-reviews'
import { RoundReviewDialog } from './lazy-dialogs'
import './round-reviews.css'

const ACCESS_LABELS = {
  organizer: m.interview_access_organizer,
  interviewer: m.interview_access_interviewer,
  evaluator: m.interview_access_evaluator,
}
const SOURCE_LABELS = { proxy: m.interview_review_proxy_by, link: m.interview_review_via_link }
const RECOMMENDATION = Object.fromEntries(REVIEW_RECOMMENDATIONS.map((item) => [item.value, item]))

const initial = (name) => (name || '?').trim().charAt(0).toUpperCase()

/** Điểm trung bình, tiến độ chấm và phân bố đề xuất trong một khối. */
function Stats({ summary, done, total }) {
  const counted = REVIEW_RECOMMENDATIONS.filter((item) => summary?.by_recommendation?.[item.value])
  return (
    <div className="rr-stats">
      <div className="rr-stats__score">
        <StarIcon aria-hidden />
        <strong>{summary?.average_rating ? formatNumber(summary.average_rating) : '—'}</strong>
        <span>/5</span>
      </div>
      <div className="rr-stats__main">
        <div className="rr-stats__row">
          <span>{m.interview_reviews_progress({ done, total })}</span>
          <span className="rr-stats__legend">
            {counted.map((item) => (
              <span key={item.value} data-tone={item.tone}>{item.label} {summary.by_recommendation[item.value]}</span>
            ))}
          </span>
        </div>
        {/* Thanh chia theo đề xuất trên tổng số người chấm; phần trống là người chưa chấm. */}
        <div className="rr-stats__bar" aria-hidden>
          {counted.map((item) => (
            <span key={item.value} data-tone={item.tone} style={{ width: `${(summary.by_recommendation[item.value] / Math.max(total, summary.total)) * 100}%` }} />
          ))}
        </div>
      </div>
    </div>
  )
}

function Card({ review, actions }) {
  const recommendation = RECOMMENDATION[review.recommendation]
  const source = SOURCE_LABELS[review.source]?.()
  return (
    <li className="rr-item">
      <span className="rr-avatar" aria-hidden>{initial(review.reviewer_name)}</span>
      <div className="rr-item__body">
        <div className="rr-item__head">
          <span className="rr-item__who">
            <strong>{review.reviewer_name}</strong>
            <small>{[source, formatDateTime(review.updated_at)].filter(Boolean).join(' · ')}</small>
          </span>
          <Badge tone={recommendation?.tone || 'neutral'}>{review.recommendation_label}</Badge>
        </div>
        {review.rating && <Rating readOnly value={review.rating} />}
        {review.strengths && <p className="rr-note" data-kind="plus"><strong>{m.employer_workspace_app_strengths()}</strong> {review.strengths}</p>}
        {review.concerns && <p className="rr-note" data-kind="minus"><strong>{m.employer_workspace_app_concerns()}</strong> {review.concerns}</p>}
        {actions}
      </div>
    </li>
  )
}

function Person({ name, role, reviewed, onRemind, reminding, extra }) {
  return (
    <li className="rr-item rr-item--person">
      <span className="rr-avatar" aria-hidden>{initial(name)}</span>
      <span className="rr-item__who">
        <strong>{name}</strong>
        <small>{role}</small>
      </span>
      <span className="rr-item__actions">
        <span className="rr-status" data-done={reviewed || undefined}>{reviewed ? m.interview_reviews_done() : m.interview_reviews_pending()}</span>
        {onRemind && <Button size="sm" variant="ghost" loading={reminding} onClick={onRemind}>{m.interview_reviews_remind()}</Button>}
        {extra}
      </span>
    </li>
  )
}

/**
 * Chi tiết đánh giá một vòng (mở từ dòng tóm tắt): khối điểm và phân bố đề xuất, rồi hai
 * mục Phiếu / Người chấm. Người PV chỉ thấy phiếu người khác sau khi gửi phiếu của mình;
 * người tổ chức nhắc, thu hồi link và nhập đánh giá thay.
 */
export default function RoundReviewsDialog({ interview, roundLabel, onClose }) {
  const query = useRoundReviews(interview.public_id)
  const refresh = useRefreshRound(interview)
  const [proxy, setProxy] = useState(null)
  const [tab, setTab] = useState(null)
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
  // Chưa có phiếu nào để xem thì mở thẳng danh sách người chấm.
  const view = tab || (board && !board.results.length && !board.hidden_count ? 'people' : 'reviews')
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
      onClose={onClose}
      className="rr-dialog"
      title={m.interview_reviews_dialog_title({ round: roundLabel })}
      description={interview.candidate?.name || undefined}
      footer={organizer && <Button onClick={() => setProxy({})}>{m.interview_review_proxy()}</Button>}
    >
      {query.isPending && <SkeletonText lines={4} />}
      {query.isError && <p className="m-0 text-sm text-danger">{m.interview_reviews_load_failed()}</p>}
      {board && (
        <div className="rr-body">
          <Stats summary={board.summary} done={done} total={total} />
          <Segmented
            block
            size="sm"
            value={view}
            onChange={setTab}
            options={[
              { value: 'reviews', label: m.interview_reviews_cards({ count: board.results.length + board.hidden_count }) },
              { value: 'people', label: m.interview_reviews_people_count({ count: total }) },
            ]}
          />
          {view === 'reviews' && (
            <>
              {board.hidden_count > 0 && <p className="rr-hint">{m.interview_reviews_hidden({ count: board.hidden_count })}</p>}
              {!board.results.length && !board.hidden_count && <p className="rr-hint">{m.interview_reviews_empty()}</p>}
              <ul className="rr-list">
                {board.results.map((review) => (
                  <Card
                    key={review.id}
                    review={review}
                    actions={organizer && review.source === 'proxy' && (
                      <span className="rr-item__links">
                        <Button size="sm" variant="link" onClick={() => setProxy(review)}>{m.interview_edit()}</Button>
                        <Button size="sm" variant="link" danger onClick={() => removeProxy(review)}>{m.interview_review_delete()}</Button>
                      </span>
                    )}
                  />
                ))}
              </ul>
            </>
          )}
          {view === 'people' && (
            <ul className="rr-list">
              {board.members.map((member) => (
                <Person
                  key={member.public_id}
                  name={member.name}
                  role={ACCESS_LABELS[member.access]?.() || member.access}
                  reviewed={member.reviewed}
                  reminding={remind.isPending && remind.variables?.member === member.public_id}
                  onRemind={!member.reviewed && !member.is_me ? remindButton({ member: member.public_id }, member.public_id) : null}
                />
              ))}
              {links.map((link) => (
                <Person
                  key={link.public_id}
                  name={link.reviewer_name}
                  role={[m.interview_review_via_link(), link.email].filter(Boolean).join(' · ')}
                  reviewed={link.has_review}
                  reminding={remind.isPending && remind.variables?.link === link.public_id}
                  onRemind={!link.has_review && link.email ? remindButton({ link: link.public_id }, link.public_id) : null}
                  extra={organizer && link.status === 'active' && (
                    <Button size="sm" variant="ghost" danger onClick={() => revoke(link)}>{m.employer_workspace_share_revoke()}</Button>
                  )}
                />
              ))}
            </ul>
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
