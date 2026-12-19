import { IdCardIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { connectPath, useConversation, useMessagePin, useSyncConversationsPresence } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { ConversationList } from '@/features/common/messaging/browse-conversations'
import {
  Composer,
  ConversationHeader,
  ConversationMediaPanel,
  MessageThread,
  PinnedBar,
  useConnectRealtime,
} from '@/features/common/messaging/chat-conversation'
import { m } from '@/shared/config/i18n'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { Button, Dialog, IconButton, Sheet, SkeletonText } from '@/shared/ui/core'
import './connect.css'

function ThreadPane({
  portal,
  conversationId,
  onBack,
  contextButton,
  attachItems,
  getCounterpartAction,
  renderCvActions,
  renderInterviewActions,
  typing,
}) {
  const query = useConversation(portal, conversationId)
  const conversation = query.data
  const threadRef = useRef(null)
  const [replyTo, setReplyTo] = useState(null)
  const pin = useMessagePin(portal, conversationId)
  if (query.isPending) return <div className="pc-inbox__state"><SkeletonText avatar lines={3} className="pc-inbox__skeleton" /></div>
  if (!conversation) {
    return (
      <div className="pc-inbox__state pc-note">
        <p>{m.connect_thread_not_found()}</p>
        {onBack && <Button variant="link" onClick={onBack}>{m.connect_back_to_list()}</Button>}
      </div>
    )
  }
  const counterpartAction = getCounterpartAction?.(conversation) || null
  return (
    <>
      <ConversationHeader conversation={conversation} portal={portal} onBack={onBack} extra={contextButton} counterpartAction={counterpartAction} />
      <PinnedBar
        pinnedMessages={conversation.pinned_messages || []}
        counterpartName={conversation.counterpart?.name}
        canSend={conversation.can_send}
        onJump={(id) => threadRef.current?.scrollToMessage(id)}
        onUnpin={pin}
      />
      <MessageThread
        key={conversationId}
        ref={threadRef}
        portal={portal}
        conversation={conversation}
        typing={typing}
        counterpartAction={counterpartAction}
        renderCvActions={(message) => renderCvActions?.(message, conversation)}
        renderInterviewActions={(message) => renderInterviewActions?.(message, conversation)}
        onReply={setReplyTo}
      />
      <Composer
        key={`composer-${conversationId}`}
        portal={portal}
        conversation={conversation}
        attachItems={attachItems?.(conversation) || []}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        onFocus={() => threadRef.current?.scrollToLatest()}
      />
    </>
  )
}

export default function ConnectInbox({
  portal,
  conversationId,
  emptyListHint,
  contextTitle,
  contextWithoutConversation = false,
  renderContext,
  ...slots
}) {
  const navigate = useNavigate()
  const { settings, loading } = useSiteSettings()
  const wide = useMediaQuery('(min-width: 1200px)')
  const medium = useMediaQuery('(min-width: 768px)')
  const [contextFor, setContextFor] = useState(null)
  const contextOpen = contextFor === (conversationId || '')
  const closeContext = () => setContextFor(null)
  const typingIn = useConnectRealtime({ portal, activeId: conversationId })
  const { data: conversation = null } = useConversation(portal, conversationId)
  const showList = medium || !conversationId
  const showThread = medium || Boolean(conversationId)
  useSyncConversationsPresence(
    portal,
    settings.connect_enabled === true && !showList && conversationId ? [conversationId] : [],
  )

  if (settings.connect_enabled !== true) {
    return (
      <div className="pc-inbox pc-inbox--state">
        {loading ? <SkeletonText lines={4} className="pc-inbox__skeleton" /> : <p className="pc-note">{m.connect_disabled()}</p>}
      </div>
    )
  }

  const hasContext = Boolean(renderContext) && (contextWithoutConversation || conversation)
  const contextButton = hasContext && !wide ? (
    <IconButton label={contextTitle} onClick={() => setContextFor(conversationId || '')}><IdCardIcon /></IconButton>
  ) : null
  const contextVisible = wide || contextOpen
  const context = hasContext ? (
    <div className="pc-context-stack">
      {renderContext({ conversation })}
      {conversation && (
        <ConversationMediaPanel
          key={conversation.public_id}
          portal={portal}
          conversationId={conversation.public_id}
          enabled={contextVisible}
        />
      )}
    </div>
  ) : null

  return (
    <div className={`pc-inbox${wide ? ' pc-inbox--wide' : ''}${medium ? ' pc-inbox--medium' : ''}`}>
      {showList && (
        <div className="pc-inbox__list">
          <ConversationList
            portal={portal}
            activeId={conversationId}
            emptyHint={emptyListHint}
            extra={contextWithoutConversation && !conversationId ? contextButton : null}
          />
        </div>
      )}
      {showThread && (
        <section className="pc-inbox__thread" aria-label={m.connect_thread_label()}>
          {conversationId ? (
            <ThreadPane
              key={conversationId}
              {...slots}
              portal={portal}
              conversationId={conversationId}
              typing={typingIn === conversationId}
              onBack={medium ? null : () => navigate(connectPath(portal))}
              contextButton={contextButton}
            />
          ) : (
            <p className="pc-inbox__state pc-note">{m.connect_thread_pick()}</p>
          )}
        </section>
      )}
      {wide && hasContext && (
        <aside className="pc-inbox__context" aria-label={contextTitle}>
          <h2 className="pc-inbox__context-title">{contextTitle}</h2>
          <div className="pc-inbox__context-body">{context}</div>
        </aside>
      )}
      {!wide && hasContext && medium && (
        <Sheet open={contextOpen} onClose={closeContext} title={contextTitle}>
          {context}
        </Sheet>
      )}
      {!medium && hasContext && (
        <Dialog open={contextOpen} onClose={closeContext} title={contextTitle}>
          <div className="pc-inbox__sheet">{context}</div>
        </Dialog>
      )}
    </div>
  )
}
