import { PaperclipIcon, PlusIcon, ReplyIcon, SendHorizontalIcon, SmileIcon, XIcon } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { lockedReasonText, useConversationOptions, useSendMessage } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { sendRealtime } from '@/shared/api/realtime-socket'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, IconButton, Menu, Popover } from '@/shared/ui/core'
import { replyAuthor, replySnippetText, toReplyPreview } from '../lib/message-snippet'
import { shouldSendTyping } from '../model/realtime-sync'

const EmojiPicker = lazy(() => import('./EmojiPicker'))

const MAX_TEXT_LENGTH = 2000
const MAX_TEXTAREA_PX = 116
const ACCEPTED_FILES = '.pdf,.docx,.png,.jpg,.jpeg,.webp'
const ACCEPTED_EXTENSIONS = new Set(ACCEPTED_FILES.split(','))
const DEFAULT_ATTACHMENT_MB = 10

const FIELD_SIZING = typeof CSS !== 'undefined' && Boolean(CSS.supports?.('field-sizing', 'content'))

function autosize(element, { shrink = false } = {}) {
  if (!element || FIELD_SIZING) return
  if (shrink) element.style.height = 'auto'
  element.style.height = `${Math.min(element.scrollHeight, MAX_TEXTAREA_PX)}px`
}

function UnblockButton({ portal, conversationId }) {
  const { block } = useConversationOptions(portal, conversationId)
  return (
    <Button variant="link" loading={block.isPending} onClick={() => block.mutate(false)}>
      {m.connect_menu_unblock()}
    </Button>
  )
}

export default function Composer({ portal, conversation, attachItems = [], replyTo = null, onCancelReply, onFocus }) {
  const conversationId = conversation.public_id
  const { send } = useSendMessage(portal, conversationId)
  const { settings } = useSiteSettings()
  const [text, setText] = useState('')
  const [emojiOpen, setEmojiOpen] = useState(false)
  const textareaRef = useRef(null)
  const fileRef = useRef(null)
  const typingSentRef = useRef(0)
  const maxMb = Number(settings.connect_attachment_max_mb) || DEFAULT_ATTACHMENT_MB
  const remaining = conversation.candidate_limit_remaining

  useEffect(() => {
    if (replyTo) textareaRef.current?.focus()
  }, [replyTo])

  if (!conversation.can_send || remaining === 0) {
    return (
      <p className="pc-composer pc-composer--locked" role="status">
        {conversation.can_send ? m.connect_limit_reached() : lockedReasonText(conversation.locked_reason)}
        {conversation.locked_reason === 'blocked_by_me' && <UnblockButton portal={portal} conversationId={conversationId} />}
      </p>
    )
  }

  const submit = () => {
    const body = text.trim()
    if (!body) return
    if (body.length > MAX_TEXT_LENGTH) {
      toast.error(m.connect_text_too_long({ max: MAX_TEXT_LENGTH }))
      return
    }
    const target = replyTo
    setText('')
    onCancelReply?.()
    window.requestAnimationFrame(() => autosize(textareaRef.current, { shrink: true }))
    send(
      { kind: 'text', body, ...(target?.public_id ? { reply_to: target.public_id } : {}) },
      target ? { replyTo: toReplyPreview(target) } : undefined,
    )
  }

  const handleChange = (event) => {
    setText(event.target.value)
    autosize(event.target, { shrink: event.target.value.length < text.length })
    const now = Date.now()
    if (event.target.value && shouldSendTyping(typingSentRef.current, now)) {
      typingSentRef.current = now
      sendRealtime({ type: 'typing', conversation: conversationId })
    }
  }

  const insertEmoji = (emoji) => {
    const element = textareaRef.current
    const start = element?.selectionStart ?? text.length
    const end = element?.selectionEnd ?? text.length
    setText(`${text.slice(0, start)}${emoji}${text.slice(end)}`)
    window.requestAnimationFrame(() => {
      if (!element) return
      element.focus()
      element.setSelectionRange(start + emoji.length, start + emoji.length)
      autosize(element)
    })
  }

  const handleFile = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const extension = `.${file.name.split('.').pop()?.toLowerCase()}`
    if (!ACCEPTED_EXTENSIONS.has(extension)) {
      toast.error(m.connect_file_type_invalid())
      return
    }
    if (file.size > maxMb * 1024 * 1024) {
      toast.error(m.connect_file_too_large({ max: maxMb }))
      return
    }
    const target = replyTo
    onCancelReply?.()
    send(
      { file, ...(target?.public_id ? { reply_to: target.public_id } : {}) },
      target ? { replyTo: toReplyPreview(target) } : undefined,
    )
  }

  const menuItems = [
    ...attachItems.map(({ key, icon, label, disabled, onClick }) => ({ key, icon, label, disabled, onSelect: onClick })),
    { key: 'file', icon: <PaperclipIcon aria-hidden />, label: m.connect_attach_file(), onSelect: () => fileRef.current?.click() },
  ]

  return (
    <div className="pc-composer">
      {replyTo && (
        <div className="pc-reply-bar">
          <ReplyIcon className="pc-reply-bar__icon" aria-hidden />
          <div className="pc-reply-bar__body">
            <span className="pc-reply-bar__author">
              {m.connect_replying_to({ name: replyAuthor(replyTo, conversation.counterpart?.name) })}
            </span>
            <span className="pc-reply-bar__text">{replySnippetText(replyTo)}</span>
          </div>
          <IconButton size="sm" label={m.connect_reply_cancel()} onClick={onCancelReply}>
            <XIcon aria-hidden />
          </IconButton>
        </div>
      )}
      {remaining > 0 && <p className="pc-composer__hint">{m.connect_limit_remaining({ count: remaining })}</p>}
      <div className="pc-composer__row">
        <Menu
          side="top"
          align="start"
          items={menuItems}
          trigger={<IconButton label={m.connect_attach_label()}><PlusIcon aria-hidden /></IconButton>}
        />
        <Popover
          open={emojiOpen}
          onOpenChange={setEmojiOpen}
          side="top"
          width="auto"
          flush
          trigger={<IconButton label={m.connect_emoji_label()}><SmileIcon aria-hidden /></IconButton>}
        >
          <Suspense fallback={<div className="pc-emoji pc-emoji--loading" />}>
            <EmojiPicker onPick={insertEmoji} />
          </Suspense>
        </Popover>
        <input ref={fileRef} type="file" accept={ACCEPTED_FILES} hidden onChange={handleFile} />
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          maxLength={MAX_TEXT_LENGTH + 200}
          onChange={handleChange}
          onFocus={onFocus}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && replyTo) {
              event.preventDefault()
              onCancelReply?.()
              return
            }
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              submit()
            }
          }}
          placeholder={m.connect_composer_placeholder()}
          aria-label={m.connect_composer_placeholder()}
          className="pc-composer__input"
        />
        <IconButton label={m.connect_send()} disabled={!text.trim()} onClick={submit} className="pc-composer__send">
          <SendHorizontalIcon aria-hidden />
        </IconButton>
      </div>
    </div>
  )
}
