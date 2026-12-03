import { CircleAlertIcon } from 'lucide-react'
import { Fragment, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import {
  seenMessageSeq,
  setActiveConversation,
  systemMessageText,
  useMessageReaction,
  useMessageRecall,
  useSendMessage,
} from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { formatClockTime, formatRelativeDay, localDayKey } from '@/shared/lib/date-time'
import { useIntersection } from '@/shared/hooks/use-intersection'
import { unlockSoundOnInteraction } from '@/shared/lib/sound-player'
import { Avatar, Button, SkeletonText } from '@/shared/ui/core'
import { useConversationThread } from '../model/use-conversation-thread'
import { useMarkRead } from '../model/use-mark-read'
import MessageContent, { CARD_KINDS } from './MessageContent'
import { ReactionBadge, ReactionPicker } from './MessageReactions'
import RecallButton from './RecallButton'

// Cách đáy dưới ngưỡng này thì tin mới tự cuộn xuống; xa hơn là người dùng đang đọc lại.
const STICK_THRESHOLD_PX = 120

function MessageStatus({ message, seen, onRetry }) {
  if (message.status === 'sending') return <span className="pc-msg__status">{m.connect_message_sending()}</span>
  if (message.status === 'failed') {
    return (
      <span className="pc-msg__status pc-msg__status--failed">
        <CircleAlertIcon aria-hidden /> {m.connect_message_failed()}
        <Button variant="link" className="pc-msg__retry" onClick={() => onRetry(message)}>{m.connect_retry()}</Button>
      </span>
    )
  }
  return seen ? <span className="pc-msg__status">{m.connect_message_seen()}</span> : null
}

function Welcome({ conversation }) {
  const { counterpart = {}, job = {} } = conversation
  return (
    <div className="pc-welcome">
      <Avatar src={counterpart.avatar_url} name={counterpart.name} size={56} />
      <strong className="pc-welcome__name">{counterpart.name}</strong>
      {job.title && <span className="pc-welcome__text">{job.title}</span>}
      <span className="pc-welcome__text">{m.connect_thread_welcome()}</span>
    </div>
  )
}

/**
 * Message history of one conversation: day separators, bubbles grouped by side,
 * cards by kind, older pages when scrolling up (position kept), "Đã xem" under my
 * last read message, reactions (picker beside each delivered bubble while the
 * conversation is open), unsend on my bubble for 60 seconds. Mount with `key={conversation.public_id}` to reset scroll.
 */
export default function MessageThread({ portal, conversation, typing = false, renderCvActions, renderInterviewActions, ref }) {
  const conversationId = conversation.public_id
  const thread = useConversationThread(portal, conversationId)
  const { retry } = useSendMessage(portal, conversationId)
  const react = useMessageReaction(portal, conversationId)
  const onReact = conversation.can_send ? react : null
  const recall = useMessageRecall(portal, conversationId)
  const { messages } = thread
  const scrollRef = useRef(null)
  const topRef = useRef(null)
  const stickRef = useRef(true)
  const lastTopRef = useRef(0)
  const layoutRef = useRef({ firstSeq: null, lastKey: null, height: 0 })
  const seenSeq = seenMessageSeq(messages, conversation.peer_last_read_seq)

  useMarkRead(portal, conversationId, messages)
  useEffect(() => setActiveConversation(conversationId), [conversationId])
  // Tin đến trong hội thoại đang mở có tiếng nhẹ (useConnectUnreadCount) khi người dùng đã chạm/gõ.
  useEffect(unlockSoundOnInteraction, [])
  useIntersection(topRef, thread.loadOlder, { rootRef: scrollRef, enabled: thread.hasMore && !thread.loadingOlder })

  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const previous = layoutRef.current
    const first = messages[0]?.seq ?? null
    const last = messages.at(-1)
    const lastKey = last ? last.seq ?? last.client_id : null
    if (previous.firstSeq && first && first < previous.firstSeq && previous.lastKey === lastKey) {
      element.scrollTop += element.scrollHeight - previous.height
    } else if ((lastKey !== previous.lastKey && (stickRef.current || last?.mine)) || (typing && stickRef.current)) {
      element.scrollTop = element.scrollHeight
    }
    layoutRef.current = { firstSeq: first, lastKey, height: element.scrollHeight }
  }, [messages, typing])

  // Bàn phím điện thoại mở hoặc ô soạn tin giãn ra làm khung hẹp lại mà scrollTop giữ nguyên:
  // tin mới nhất bị đẩy khuất dưới đáy. Đang bám đáy thì bám tiếp.
  useEffect(() => {
    const element = scrollRef.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => {
      if (stickRef.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Ô soạn tin gọi khi được chạm vào: đưa về tin mới nhất như các ứng dụng chat.
  useImperativeHandle(ref, () => ({
    scrollToLatest() {
      const element = scrollRef.current
      if (!element) return
      stickRef.current = true
      element.scrollTop = element.scrollHeight
    },
  }), [])

  // Chỉ thôi bám đáy khi người dùng thật sự cuộn lên (scrollTop giảm). Khung hẹp lại vì bàn phím
  // giữ nguyên scrollTop nhưng sự kiện scroll có thể đến trước ResizeObserver với khoảng hở lớn.
  const handleScroll = () => {
    const element = scrollRef.current
    const top = element.scrollTop
    if (element.scrollHeight - top - element.clientHeight < STICK_THRESHOLD_PX) stickRef.current = true
    else if (top < lastTopRef.current) stickRef.current = false
    lastTopRef.current = top
  }
  const handleMediaLoad = () => {
    const element = scrollRef.current
    if (element && stickRef.current) element.scrollTop = element.scrollHeight
  }

  const sideOf = (message) => (message.kind === 'system' ? 'system' : message.mine)
  return (
    <div ref={scrollRef} onScroll={handleScroll} className="pc-thread" role="log" aria-label={m.connect_thread_label()}>
      <div className="pc-thread__column">
        <div ref={topRef} className="pc-thread__sentinel" aria-hidden />
        {(thread.isPending || thread.loadingOlder) && <SkeletonText lines={3} className="pc-thread__skeleton" />}
        {thread.isError && (
          <div className="pc-note">
            <p>{m.connect_thread_load_failed()}</p>
            <Button variant="link" onClick={() => thread.refetch()}>{m.connect_retry()}</Button>
          </div>
        )}
        {thread.isSuccess && !messages.some((message) => message.kind !== 'system') && <Welcome conversation={conversation} />}
        <div className="pc-thread__list">
          {messages.map((message, index) => {
            const before = messages[index - 1]
            const newDay = !before || localDayKey(before.created_at) !== localDayKey(message.created_at)
            const grouped = !newDay && sideOf(before) === sideOf(message)
            const key = message.seq ? `s${message.seq}` : `c${message.client_id}`
            const separator = newDay ? <p className="pc-thread__day">{formatRelativeDay(message.created_at)}</p> : null
            if (message.kind === 'system') {
              return (
                <Fragment key={key}>
                  {separator}
                  <p className="pc-msg-system">{systemMessageText(message, conversation.my_role)}</p>
                </Fragment>
              )
            }
            // Tin đã thu hồi/xóa chỉ còn một dòng chữ trong bong bóng, kể cả khi vốn là thẻ.
            const gone = message.recalled || message.erased
            const card = CARD_KINDS.has(message.kind) && !gone
            const time = <time className="pc-msg__time" dateTime={message.created_at}>{formatClockTime(message.created_at)}</time>
            const content = (
              <MessageContent
                portal={portal}
                conversationId={conversationId}
                message={message}
                renderCvActions={renderCvActions}
                renderInterviewActions={renderInterviewActions}
                onMediaLoad={handleMediaLoad}
              />
            )
            const counterpart = conversation.counterpart || {}
            const reactable = onReact && message.public_id && !gone
            const bubble = (
              <div className={`pc-msg ${message.mine ? 'pc-msg--mine' : 'pc-msg--theirs'}${grouped ? ' pc-msg--grouped' : ''}`}>
                <div className="pc-msg__main">
                  {card ? content : (
                    <div className={`pc-msg__bubble${message.status === 'failed' ? ' pc-msg__bubble--failed' : ''}${gone ? ' pc-msg__bubble--gone' : ''}`}>
                      <span className="pc-msg__text">{content}</span>
                      {time}
                    </div>
                  )}
                  {reactable && <ReactionPicker message={message} onReact={onReact} />}
                  {message.mine && <RecallButton message={message} onRecall={recall} />}
                </div>
                <ReactionBadge message={message} peerName={counterpart.name} onReact={onReact} />
                {card && time}
                {message.mine && <MessageStatus message={message} seen={message.seq === seenSeq} onRetry={retry} />}
              </div>
            )
            return (
              <Fragment key={key}>
                {separator}
                {message.mine ? bubble : (
                  // Tin bên kia: avatar ở tin đầu mỗi cụm, các tin sau chừa chỗ cho thẳng hàng.
                  <div className={`pc-msg-row${grouped ? ' pc-msg-row--grouped' : ''}`}>
                    {grouped
                      ? <span className="pc-msg-row__spacer" aria-hidden />
                      : <Avatar src={counterpart.avatar_url} name={counterpart.name} size={32} />}
                    {bubble}
                  </div>
                )}
              </Fragment>
            )
          })}
        </div>
        {typing && <p className="pc-thread__typing" aria-live="polite">{m.connect_typing()}</p>}
      </div>
    </div>
  )
}
