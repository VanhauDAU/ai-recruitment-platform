import { m } from '@/shared/config/i18n'

const KIND_PREVIEWS = {
  job: m.connect_preview_job,
  cv: m.connect_preview_cv,
  file: m.connect_preview_file,
  image: m.connect_preview_image,
  interview: m.connect_preview_interview,
  system: m.connect_preview_system,
  // Hội thoại có tin cuối vừa bị thu hồi (`last_message_kind`).
  recalled: m.connect_preview_recalled,
}

/** One line for a list row or a toast: text as is, other kinds by label. */
export function messagePreview(message, { myRole } = {}) {
  if (!message) return ''
  const text = message.kind === 'text'
    ? (message.preview ?? message.body ?? '').replace(/\s+/g, ' ').trim()
    : (KIND_PREVIEWS[message.kind] || m.connect_preview_system)()
  return myRole && message.sender_role === myRole ? m.connect_preview_you({ text }) : text
}

const LOCKED_REASONS = {
  unavailable: m.connect_locked_unavailable,
  blocked: m.connect_locked_blocked,
  withdrawn: m.connect_locked_withdrawn,
  blocked_by_me: m.connect_locked_blocked_by_me,
  closed: m.connect_locked_closed,
  account: m.connect_locked_account,
  handover: m.connect_locked_handover,
  disabled: m.connect_locked_disabled,
}

export function lockedReasonText(reason) {
  return (LOCKED_REASONS[reason] || m.connect_locked_unavailable)()
}

const SYSTEM_EVENTS = {
  started: () => m.connect_system_started(),
  interview_accepted: (actor) => m.connect_system_interview_accepted({ actor }),
  interview_declined: (actor) => m.connect_system_interview_declined({ actor }),
  interview_reschedule_requested: (actor) => m.connect_system_interview_reschedule_requested({ actor }),
  interview_cancelled: (actor) => m.connect_system_interview_cancelled({ actor }),
}

function actorLabel(actorRole, myRole) {
  if (actorRole && actorRole === myRole) return m.connect_actor_you()
  if (actorRole === 'recruiter') return m.connect_actor_recruiter()
  if (actorRole === 'candidate') return m.connect_actor_candidate()
  return m.connect_actor_system()
}

/** Sentence for a `kind=system` message, in the viewer's words ("Bạn đã…"). */
export function systemMessageText(message, myRole) {
  const event = message?.system?.event
  const render = SYSTEM_EVENTS[event]
  if (render) return render(actorLabel(message.system.actor_role, myRole))
  return message?.body || m.connect_preview_system()
}
