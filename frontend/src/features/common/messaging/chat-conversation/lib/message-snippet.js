import { messagePreview } from '@/entities/messaging/conversation'
import { m } from '@/shared/config/i18n'

export function replyAuthor(target, counterpartName) {
  if (!target) return ''
  return target.mine ? m.connect_actor_you() : (counterpartName || m.connect_counterpart_fallback())
}

export function replySnippetText(target) {
  if (!target) return ''
  if (target.recalled) return m.connect_message_recalled()
  if (target.erased) return m.connect_message_erased()
  if (target.kind === 'text') return (target.body || '').replace(/\s+/g, ' ').trim()
  if (target.file_name) return target.file_name
  if (target.file?.name) return target.file.name
  if (target.cv?.title) return target.cv.title
  if (target.job?.title) return target.job.title
  return messagePreview(target)
}

export function toReplyPreview(message) {
  if (!message) return null
  return {
    public_id: message.public_id,
    seq: message.seq,
    kind: message.kind,
    sender_role: message.sender_role,
    mine: message.mine,
    body: message.kind === 'text' ? (message.body || '').slice(0, 140) : '',
    file_name: message.file?.name || message.cv?.title || message.job?.title || '',
    recalled: false,
    erased: false,
  }
}
