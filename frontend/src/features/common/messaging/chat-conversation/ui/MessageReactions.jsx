import { SmilePlusIcon } from 'lucide-react'
import { useState } from 'react'
import { REACTION_EMOJIS } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { Popover } from '@/shared/ui/core'

const LABELS = {
  '👍': m.connect_reaction_like,
  '❤️': m.connect_reaction_love,
  '😆': m.connect_reaction_haha,
  '😮': m.connect_reaction_wow,
  '😢': m.connect_reaction_sad,
  '🙏': m.connect_reaction_thanks,
}

/** Smiley button beside a bubble; opens the fixed reaction row. My current pick is pressed. */
export function ReactionPicker({ message, onReact }) {
  const [open, setOpen] = useState(false)
  const trigger = (
    <button type="button" className="pc-react__trigger" aria-label={m.connect_reaction_add()}>
      <SmilePlusIcon aria-hidden />
    </button>
  )
  return (
    <Popover trigger={trigger} open={open} onOpenChange={setOpen} side="top" align="center" width="auto" className="pc-react__popup">
      <div className="pc-react__row" role="group" aria-label={m.connect_reaction_add()}>
        {REACTION_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={LABELS[emoji]()}
            title={LABELS[emoji]()}
            aria-pressed={message.my_reaction === emoji}
            className="pc-react__item"
            onClick={() => {
              setOpen(false)
              onReact(message, emoji)
            }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </Popover>
  )
}

/** Reactions under a bubble; tapping it removes mine (when I can still react). */
export function ReactionBadge({ message, peerName, onReact }) {
  const { my_reaction: mine, peer_reaction: peer } = message
  if (!mine && !peer) return null
  const emojis = [...new Set([peer, mine].filter(Boolean))]
  const label = [
    peer && m.connect_reaction_by({ name: peerName, emoji: peer }),
    mine && m.connect_reaction_by_me({ emoji: mine }),
  ].filter(Boolean).join(' · ')
  const content = (
    <>
      {emojis.join('')}
      {mine && peer && <span className="pc-react__count">2</span>}
    </>
  )
  if (!mine || !onReact) return <span className="pc-react__badge" title={label} aria-label={label}>{content}</span>
  return (
    <button
      type="button"
      className="pc-react__badge"
      title={`${label} — ${m.connect_reaction_remove()}`}
      aria-label={`${label}. ${m.connect_reaction_remove()}`}
      onClick={() => onReact(message, mine)}
    >
      {content}
    </button>
  )
}
