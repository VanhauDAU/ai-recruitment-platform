import { CircleAlertIcon, PinIcon, ReplyIcon } from 'lucide-react'
import { memo } from 'react'
import { m } from '@/shared/config/i18n'
import { formatClockTime } from '@/shared/lib/date-time'
import { Button } from '@/shared/ui/core'
import { buildMessageActions } from '../lib/message-actions'
import { replyAuthor, replySnippetText } from '../lib/message-snippet'
import CounterpartAvatar from './CounterpartAvatar'
import MessageContent, { CARD_KINDS } from './MessageContent'
import { MessageActionTrigger, MessageContextMenu } from './MessageContextMenu'
import { ReactionBadge, ReactionPicker } from './MessageReactions'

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

function ReplyQuote({ replyTo, counterpartName, onJump }) {
  if (!replyTo) return null
  return (
    <button
      type="button"
      className="pc-reply-quote"
      onClick={() => replyTo.public_id && onJump?.(replyTo.public_id)}
    >
      <span className="pc-reply-quote__author">{replyAuthor(replyTo, counterpartName)}</span>
      <span className="pc-reply-quote__text">{replySnippetText(replyTo)}</span>
    </button>
  )
}

const MessageItem = memo(function MessageItem({
  portal,
  conversationId,
  message,
  grouped,
  seen,
  highlighted,
  canSend,
  counterpartName,
  counterpartAvatarUrl,
  counterpartOnline,
  counterpartAction,
  renderCvActions,
  renderInterviewActions,
  onMediaLoad,
  onReact,
  onReply,
  onPin,
  onRequestRecall,
  onRetry,
  onJumpToMessage,
}) {
  const gone = message.recalled || message.erased
  const card = CARD_KINDS.has(message.kind) && !gone
  const time = (
    <span className="pc-msg__meta">
      {message.pinned && !gone && <PinIcon className="pc-msg__pin" aria-label={m.connect_pinned_label()} />}
      <time className="pc-msg__time" dateTime={message.created_at}>{formatClockTime(message.created_at)}</time>
    </span>
  )
  const content = (
    <MessageContent
      portal={portal}
      conversationId={conversationId}
      message={message}
      renderCvActions={renderCvActions}
      renderInterviewActions={renderInterviewActions}
      onMediaLoad={onMediaLoad}
    />
  )
  const reactable = onReact && message.public_id && !gone
  const actionItems = buildMessageActions({
    message,
    canSend,
    onReply,
    onPin,
    onRecall: onRequestRecall,
  })
  const replyQuote = !gone && message.reply_to ? (
    <ReplyQuote replyTo={message.reply_to} counterpartName={counterpartName} onJump={onJumpToMessage} />
  ) : null
  const bodyNode = card ? (
    <div className="pc-msg__card-wrap">
      {replyQuote}
      {content}
    </div>
  ) : (
    <div className={`pc-msg__bubble${message.status === 'failed' ? ' pc-msg__bubble--failed' : ''}${gone ? ' pc-msg__bubble--gone' : ''}`}>
      {replyQuote}
      <span className="pc-msg__text">{content}</span>
      {time}
    </div>
  )
  const bubble = (
    <div
      data-msg-id={message.public_id || undefined}
      className={`pc-msg ${message.mine ? 'pc-msg--mine' : 'pc-msg--theirs'}${grouped ? ' pc-msg--grouped' : ''}${highlighted ? ' pc-msg--highlight' : ''}`}
    >
      <div className="pc-msg__main">
        <MessageContextMenu items={actionItems}>
          {bodyNode}
        </MessageContextMenu>
        <div className="pc-msg__actions">
          {reactable && <ReactionPicker message={message} onReact={onReact} />}
          {canSend && onReply && message.public_id && !gone && (
            <button
              type="button"
              className="pc-react__trigger pc-react__trigger--desktop"
              aria-label={m.connect_reply()}
              title={m.connect_reply()}
              onClick={() => onReply(message)}
            >
              <ReplyIcon aria-hidden />
            </button>
          )}
          <MessageActionTrigger items={actionItems} mine={message.mine} />
        </div>
      </div>
      <ReactionBadge message={message} peerName={counterpartName} onReact={onReact} />
      {card && time}
      {message.mine && <MessageStatus message={message} seen={seen} onRetry={onRetry} />}
    </div>
  )

  if (message.mine) return bubble
  return (
    <div className={`pc-msg-row${grouped ? ' pc-msg-row--grouped' : ''}`}>
      {grouped
        ? <span className="pc-msg-row__spacer" aria-hidden />
        : (
          <CounterpartAvatar
            src={counterpartAvatarUrl}
            name={counterpartName}
            size={32}
            portal={portal}
            online={counterpartOnline}
            action={counterpartAction}
          />
        )}
      {bubble}
    </div>
  )
})

export default MessageItem
