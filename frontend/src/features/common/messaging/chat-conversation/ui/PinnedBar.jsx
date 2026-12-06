import { ChevronDownIcon, PinIcon, PinOffIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { IconButton, Popover } from '@/shared/ui/core'
import { replyAuthor, replySnippetText } from '../lib/message-snippet'

export default function PinnedBar({
  pinnedMessages = [],
  counterpartName,
  canSend,
  onJump,
  onUnpin,
}) {
  const [open, setOpen] = useState(false)
  if (!pinnedMessages.length) return null
  const latest = pinnedMessages[0]
  const multi = pinnedMessages.length > 1

  const jump = (messageId) => {
    setOpen(false)
    onJump?.(messageId)
  }

  return (
    <div className="pc-pin-bar" role="region" aria-label={m.connect_pinned_label()}>
      <PinIcon className="pc-pin-bar__icon" aria-hidden />
      <button type="button" className="pc-pin-bar__main" onClick={() => jump(latest.public_id)}>
        <span className="pc-pin-bar__author">{replyAuthor(latest, counterpartName)}</span>
        <span className="pc-pin-bar__text">{replySnippetText(latest)}</span>
      </button>
      {multi ? (
        <Popover
          open={open}
          onOpenChange={setOpen}
          side="bottom"
          align="end"
          width={300}
          trigger={(
            <button type="button" className="pc-pin-bar__more" aria-label={m.connect_pinned_expand()}>
              <span>{pinnedMessages.length}</span>
              <ChevronDownIcon aria-hidden />
            </button>
          )}
        >
          <div className="pc-pin-list">
            <p className="pc-pin-list__title">{m.connect_pinned_count({ count: pinnedMessages.length })}</p>
            <ul className="pc-pin-list__items">
              {pinnedMessages.map((item) => (
                <li key={item.public_id} className="pc-pin-list__row">
                  <button type="button" className="pc-pin-list__item" onClick={() => jump(item.public_id)}>
                    <span className="pc-pin-list__author">{replyAuthor(item, counterpartName)}</span>
                    <span className="pc-pin-list__text">{replySnippetText(item)}</span>
                  </button>
                  {canSend && (
                    <IconButton
                      size="sm"
                      label={m.connect_unpin()}
                      onClick={() => onUnpin?.(item.public_id, false)}
                    >
                      <PinOffIcon aria-hidden />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Popover>
      ) : canSend ? (
        <IconButton
          size="sm"
          label={m.connect_unpin()}
          className="pc-pin-bar__close"
          onClick={() => onUnpin?.(latest.public_id, false)}
        >
          <XIcon aria-hidden />
        </IconButton>
      ) : null}
    </div>
  )
}
