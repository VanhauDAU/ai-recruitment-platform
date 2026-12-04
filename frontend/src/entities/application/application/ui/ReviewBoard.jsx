import { CopyIcon, StarIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Button, Rating, Segmented } from '@/shared/ui/core'
import { REVIEW_RECOMMENDATIONS } from '../lib/application-status'
import { copyReviewLink, reviewBoardProgress, reviewLinkExpiry } from '../lib/review-board'
import './review-board.css'

const RECOMMENDATION = Object.fromEntries(REVIEW_RECOMMENDATIONS.map((item) => [item.value, item]))
const ACCESS_LABELS = {
  organizer: m.review_role_organizer,
  interviewer: m.review_role_interviewer,
}
const SOURCE_LABELS = { proxy: m.interview_review_proxy_by, link: m.interview_review_via_link }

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

/**
 * Một người chấm, chia cột: người (tên, vai trò · chức danh) | liên hệ (email, tình trạng
 * link) | trạng thái | thao tác. Tên dễ trùng nên luôn kèm email.
 */
function Person({ name, me, role, contact = [], status, done, children }) {
  return (
    <li className="rr-person">
      <span className="rr-avatar" aria-hidden>{initial(name)}</span>
      <span className="rr-item__who">
        <strong>{name}{me && <em className="rr-me"> · {m.review_you()}</em>}</strong>
        <small>{role}</small>
      </span>
      <span className="rr-person__contact">
        {contact.filter(Boolean).map((line, index) => (
          typeof line === 'string' ? <small key={index} title={line}>{line}</small> : <small key={index}>{line}</small>
        ))}
      </span>
      <span className="rr-person__status"><span className="rr-status" data-done={done || undefined}>{status}</span></span>
      <span className="rr-person__actions">{children}</span>
    </li>
  )
}

function expiryLabel(expiresAt) {
  const expiry = reviewLinkExpiry(expiresAt)
  return expiry && <> · <span className="rr-expiry" data-soon={expiry.soon || undefined} title={formatDateTime(expiresAt)}>{expiry.text}</span></>
}

function linkStatus(link) {
  if (link.has_review) return m.interview_reviews_done()
  if (link.status === 'revoked') return m.employer_workspace_share_status_revoked()
  if (link.status === 'expired') return m.employer_workspace_share_status_expired()
  return m.interview_reviews_pending()
}

/**
 * Bảng đánh giá của một chặng (Sàng lọc hoặc Vòng N): khối điểm, rồi hai mục Phiếu / Người
 * chấm. `board` = `{ summary, results, hidden_count?, members, links }` (cùng dạng ở cả hai API).
 * `organizer` bật các nút quản lý; `onRemind({member}|{link})`, `onRevoke(link)`,
 * `onEditProxy(review)`, `onDeleteProxy(review)` do nơi dùng gọi API của chặng đó.
 */
export default function ReviewBoard({ board, organizer, onRemind, remindingKey, onRevoke, onEditProxy, onDeleteProxy }) {
  const [tab, setTab] = useState(null)
  const [reminded, setReminded] = useState(() => new Set())
  const { done, total } = reviewBoardProgress(board)
  const hidden = board.hidden_count || 0
  // Link đã thu hồi/hết hạn mà chưa chấm thì không còn là người chấm.
  const links = (board.links || []).filter((link) => link.status === 'active' || link.has_review)
  // Chưa có phiếu nào để xem thì mở thẳng danh sách người chấm.
  const view = tab || (!board.results.length && !hidden ? 'people' : 'reviews')

  async function remind(target, key) {
    if (await onRemind(target)) setReminded((current) => new Set(current).add(key))
  }
  const remindButton = (target, key) => organizer && onRemind && !reminded.has(key) && (
    <Button size="sm" variant="ghost" loading={remindingKey === key} onClick={() => remind(target, key)}>
      {m.interview_reviews_remind()}
    </Button>
  )

  return (
    <div className="rr-body">
      <Stats summary={board.summary} done={done} total={total} />
      <Segmented
        block
        size="sm"
        value={view}
        onChange={setTab}
        options={[
          { value: 'reviews', label: m.interview_reviews_cards({ count: board.results.length + hidden }) },
          { value: 'people', label: m.interview_reviews_people_count({ count: total }) },
        ]}
      />
      {view === 'reviews' && (
        <>
          {hidden > 0 && <p className="rr-hint">{m.interview_reviews_hidden({ count: hidden })}</p>}
          {!board.results.length && !hidden && <p className="rr-hint">{m.interview_reviews_empty()}</p>}
          <ul className="rr-list">
            {board.results.map((review) => (
              <Card
                key={review.id}
                review={review}
                actions={organizer && review.source === 'proxy' && onEditProxy && (
                  <span className="rr-item__links">
                    <Button size="sm" variant="link" onClick={() => onEditProxy(review)}>{m.interview_edit()}</Button>
                    <Button size="sm" variant="link" danger onClick={() => onDeleteProxy(review)}>{m.interview_review_delete()}</Button>
                  </span>
                )}
              />
            ))}
          </ul>
        </>
      )}
      {view === 'people' && (
        <ul className="rr-list rr-people">
          <li className="rr-people__head" aria-hidden>
            <span />
            <span>{m.review_people_col_person()}</span>
            <span>{m.review_people_col_contact()}</span>
            <span>{m.review_people_col_status()}</span>
            <span />
          </li>
          {(board.members || []).map((member) => (
            <Person
              key={member.public_id}
              name={member.name}
              me={member.is_me}
              role={[ACCESS_LABELS[member.access]?.() || member.access, member.position].filter(Boolean).join(' · ')}
              contact={[member.email]}
              done={member.reviewed}
              status={member.reviewed ? m.interview_reviews_done() : m.interview_reviews_pending()}
            >
              {!member.reviewed && !member.is_me && remindButton({ member: member.public_id }, member.public_id)}
            </Person>
          ))}
          {links.map((link) => (
            <Person
              key={link.public_id}
              name={link.reviewer_name}
              role={[
                link.recipient ? m.review_role_colleague() : m.review_role_outside(),
                link.recipient_position,
              ].filter(Boolean).join(' · ')}
              contact={[
                link.email,
                <>
                  {link.open_count ? m.employer_workspace_share_open_count({ count: link.open_count }) : m.review_link_not_opened()}
                  {link.status === 'active' && expiryLabel(link.expires_at)}
                </>,
              ]}
              done={link.has_review}
              status={linkStatus(link)}
            >
              {organizer && link.url && link.status === 'active' && (
                <Button size="sm" variant="ghost" icon={<CopyIcon aria-hidden />} aria-label={m.employer_workspace_share_copy_link()} title={m.employer_workspace_share_copy_link()} onClick={() => copyReviewLink(link.url)} />
              )}
              {!link.has_review && link.status === 'active' && (link.email || link.recipient) && remindButton({ link: link.public_id }, link.public_id)}
              {organizer && onRevoke && link.status === 'active' && !link.has_review && (
                <Button size="sm" variant="ghost" danger onClick={() => onRevoke(link)}>{m.employer_workspace_share_revoke()}</Button>
              )}
            </Person>
          ))}
        </ul>
      )}
    </div>
  )
}
