import { CopyIcon, PinIcon, PinOffIcon, ReplyIcon, Undo2Icon } from 'lucide-react'
import { recallTimeLeft } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'

export function buildMessageActions({ message, canSend, onReply, onPin, onRecall }) {
  if (!message?.public_id || message.recalled || message.erased) return []
  const items = []
  if (canSend && onReply) {
    items.push({
      key: 'reply',
      icon: <ReplyIcon aria-hidden />,
      label: m.connect_reply(),
      onSelect: () => onReply(message),
    })
  }
  if (message.kind === 'text' && message.body) {
    items.push({
      key: 'copy',
      icon: <CopyIcon aria-hidden />,
      label: m.connect_copy(),
      onSelect: async () => {
        try {
          await navigator.clipboard?.writeText(message.body)
          toast.success(m.connect_copied())
        } catch {
          // Ignore clipboard denial on insecure contexts
        }
      },
    })
  }
  if (canSend && onPin) {
    items.push({
      key: 'pin',
      icon: message.pinned ? <PinOffIcon aria-hidden /> : <PinIcon aria-hidden />,
      label: message.pinned ? m.connect_unpin() : m.connect_pin(),
      onSelect: () => onPin(message.public_id, !message.pinned),
    })
  }
  if (message.mine && onRecall && recallTimeLeft(message) > 0) {
    if (items.length) items.push({ key: 'sep-recall', type: 'separator' })
    items.push({
      key: 'recall',
      icon: <Undo2Icon aria-hidden />,
      label: m.connect_recall(),
      danger: true,
      onSelect: () => onRecall(message),
    })
  }
  return items
}
