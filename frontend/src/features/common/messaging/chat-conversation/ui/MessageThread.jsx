import { Fragment, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import {
  seenMessageSeq,
  setActiveConversation,
  systemMessageText,
  useMessagePin,
  useMessageReaction,
  useMessageRecall,
  useSendMessage,
} from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { formatRelativeDay, localDayKey } from '@/shared/lib/date-time'
import { useIntersection } from '@/shared/hooks/use-intersection'
import { unlockSoundOnInteraction } from '@/shared/lib/sound-player'
import { Button, Dialog, SkeletonText } from '@/shared/ui/core'
import { useConversationThread } from '../model/use-conversation-thread'
import { useMarkRead } from '../model/use-mark-read'
import CounterpartAvatar from './CounterpartAvatar'
import MessageItem from './MessageItem'

const STICK_THRESHOLD_PX = 120

function Welcome({ conversation, counterpartAction }) {
  const { counterpart = {}, job = {} } = conversation
  return (
    <div className="pc-welcome">
      <CounterpartAvatar
        src={counterpart.avatar_url}
        name={counterpart.name}
        size={56}
        online={Boolean(counterpart.online)}
        action={counterpartAction}
      />
      <strong className="pc-welcome__name">{counterpart.name}</strong>
      {job.title && <span className="pc-welcome__text">{job.title}</span>}
      <span className="pc-welcome__text">{m.connect_thread_welcome()}</span>
    </div>
  )
}

const sideOf = (message) => (message.kind === 'system' ? 'system' : message.mine)

export default function MessageThread({
  portal,
  conversation,
  typing = false,
  counterpartAction,
  renderCvActions,
  renderInterviewActions,
  onReply,
  ref,
}) {
  const conversationId = conversation.public_id
  const thread = useConversationThread(portal, conversationId)
  const { retry } = useSendMessage(portal, conversationId)
  const react = useMessageReaction(portal, conversationId)
  const onReact = conversation.can_send ? react : null
  const recall = useMessageRecall(portal, conversationId)
  const pin = useMessagePin(portal, conversationId)
  const [recallTarget, setRecallTarget] = useState(null)
  const [highlightedId, setHighlightedId] = useState(null)
  const highlightTimerRef = useRef(null)
  const { messages } = thread
  const scrollRef = useRef(null)
  const topRef = useRef(null)
  const stickRef = useRef(true)
  const lastTopRef = useRef(0)
  const layoutRef = useRef({ firstSeq: null, lastKey: null, height: 0 })
  const seenSeq = seenMessageSeq(messages, conversation.peer_last_read_seq)
  const counterpart = conversation.counterpart || {}

  useMarkRead(portal, conversationId, messages)
  useEffect(() => setActiveConversation(conversationId), [conversationId])
  useEffect(unlockSoundOnInteraction, [])
  useEffect(() => () => window.clearTimeout(highlightTimerRef.current), [])
  useIntersection(topRef, thread.loadOlder, { rootRef: scrollRef, enabled: thread.hasMore && !thread.loadingOlder })

  const scrollToMessage = useCallback((publicId) => {
    const container = scrollRef.current
    if (!container || !publicId) return false
    const selector = `[data-msg-id="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(publicId) : publicId}"]`
    const target = container.querySelector(selector)
    if (!target) return false
    stickRef.current = false
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setHighlightedId(publicId)
    window.clearTimeout(highlightTimerRef.current)
    highlightTimerRef.current = window.setTimeout(() => setHighlightedId(null), 1500)
    return true
  }, [])

  const handleMediaLoad = useCallback(() => {
    const element = scrollRef.current
    if (element && stickRef.current) element.scrollTop = element.scrollHeight
  }, [])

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

  useEffect(() => {
    const element = scrollRef.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => {
      if (stickRef.current) element.scrollTop = element.scrollHeight
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useImperativeHandle(ref, () => ({
    scrollToLatest() {
      const element = scrollRef.current
      if (!element) return
      stickRef.current = true
      element.scrollTop = element.scrollHeight
    },
    scrollToMessage,
  }), [scrollToMessage])

  const handleScroll = () => {
    const element = scrollRef.current
    const top = element.scrollTop
    if (element.scrollHeight - top - element.clientHeight < STICK_THRESHOLD_PX) stickRef.current = true
    else if (top < lastTopRef.current) stickRef.current = false
    lastTopRef.current = top
  }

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
        {thread.isSuccess && !messages.some((message) => message.kind !== 'system') && (
          <Welcome conversation={conversation} counterpartAction={counterpartAction} />
        )}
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
            return (
              <Fragment key={key}>
                {separator}
                <MessageItem
                  portal={portal}
                  conversationId={conversationId}
                  message={message}
                  grouped={grouped}
                  seen={Boolean(message.seq && message.seq === seenSeq)}
                  highlighted={Boolean(highlightedId && highlightedId === message.public_id)}
                  canSend={conversation.can_send}
                  counterpartName={counterpart.name}
                  counterpartAvatarUrl={counterpart.avatar_url}
                  counterpartOnline={Boolean(counterpart.online)}
                  counterpartAction={counterpartAction}
                  renderCvActions={renderCvActions}
                  renderInterviewActions={renderInterviewActions}
                  onMediaLoad={handleMediaLoad}
                  onReact={onReact}
                  onReply={onReply}
                  onPin={pin}
                  onRequestRecall={setRecallTarget}
                  onRetry={retry}
                  onJumpToMessage={scrollToMessage}
                />
              </Fragment>
            )
          })}
        </div>
        {typing && <p className="pc-thread__typing" aria-live="polite">{m.connect_typing()}</p>}
      </div>
      <Dialog
        open={Boolean(recallTarget)}
        onClose={() => setRecallTarget(null)}
        title={m.connect_recall()}
        width={380}
      >
        <p className="pc-recall__text">{m.connect_recall_confirm()}</p>
        <div className="pc-recall__actions">
          <Button size="sm" onClick={() => setRecallTarget(null)}>{m.common_action_cancel()}</Button>
          <Button
            size="sm"
            variant="primary"
            danger
            onClick={() => {
              const target = recallTarget
              setRecallTarget(null)
              if (target) recall(target)
            }}
          >
            {m.connect_recall()}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
