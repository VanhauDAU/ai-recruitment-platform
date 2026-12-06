export function newClientId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    return (char === 'x' ? random : (random % 4) + 8).toString(16)
  })
}

const isPendingMessage = (message) => !message?.seq

export function lastSeq(messages = []) {
  return messages.reduce((max, message) => (message.seq > max ? message.seq : max), 0)
}

export function firstSeq(messages = []) {
  return messages.reduce((min, message) => (message.seq && (!min || message.seq < min) ? message.seq : min), 0)
}

export function mergeMessages(current = [], incoming = []) {
  const bySeq = new Map()
  const pending = new Map()
  for (const message of [...current, ...incoming]) {
    if (message.seq) bySeq.set(message.seq, message)
    else pending.set(message.client_id, message)
  }
  const confirmed = [...bySeq.values()].sort((a, b) => a.seq - b.seq)
  const confirmedIds = new Set(confirmed.map((message) => message.client_id).filter(Boolean))
  return [...confirmed, ...[...pending.values()].filter((message) => !confirmedIds.has(message.client_id))]
}

export function applyIncomingMessage(thread, message) {
  if (!thread || !message?.seq) return { thread, gap: false }
  const last = lastSeq(thread.messages)
  if (last && message.seq > last + 1) return { thread, gap: true }
  return { thread: { ...thread, messages: mergeMessages(thread.messages, [message]) }, gap: false }
}

export function replaceMessage(thread, message) {
  if (!thread || !thread.messages.some((item) => item.seq === message.seq || (item.public_id && item.public_id === message.public_id))) {
    return thread
  }
  return { ...thread, messages: mergeMessages(thread.messages, [message]) }
}

export function patchMessage(thread, publicId, patch) {
  if (!thread || !publicId) return thread
  return {
    ...thread,
    messages: thread.messages.map((message) => (message.public_id === publicId ? { ...message, ...patch } : message)),
  }
}

export function reconcileLatest(previous, page) {
  const fresh = page?.results || []
  if (!previous?.messages?.length) return { messages: mergeMessages([], fresh), hasMore: Boolean(page?.has_more) }
  const known = lastSeq(previous.messages)
  if (!fresh.length || (known && firstSeq(fresh) <= known + 1)) {
    return {
      messages: mergeMessages(previous.messages, fresh),
      hasMore: known ? previous.hasMore : Boolean(page?.has_more),
    }
  }
  return { messages: mergeMessages(previous.messages.filter(isPendingMessage), fresh), hasMore: Boolean(page?.has_more) }
}

export function prependOlder(thread, page) {
  return { messages: mergeMessages(thread?.messages, page?.results || []), hasMore: Boolean(page?.has_more) }
}

export function appendNewer(thread, page) {
  return { messages: mergeMessages(thread?.messages, page?.results || []), hasMore: thread?.hasMore ?? false }
}

export function patchPendingMessage(thread, clientId, patch) {
  if (!thread) return thread
  return {
    ...thread,
    messages: thread.messages.map((message) => (
      isPendingMessage(message) && message.client_id === clientId ? { ...message, ...patch } : message
    )),
  }
}

export function optimisticMessage({ clientId, payload, preview = {}, senderRole = '' }) {
  return {
    public_id: null,
    seq: null,
    client_id: clientId,
    kind: payload.file ? (payload.file.type?.startsWith('image/') ? 'image' : 'file') : payload.kind,
    sender_role: senderRole,
    mine: true,
    body: payload.body || '',
    created_at: new Date().toISOString(),
    job: preview.job || null,
    cv: preview.cv || null,
    file: payload.file ? { name: payload.file.name, content_type: payload.file.type, size: payload.file.size } : null,
    interview: null,
    system: null,
    pinned: false,
    pinned_at: null,
    reply_to: preview.replyTo || null,
    status: 'sending',
    payload,
  }
}

export function seenMessageSeq(messages = [], peerLastReadSeq = 0) {
  const mine = [...messages].reverse().find((message) => message.mine && message.seq)
  return mine && peerLastReadSeq >= mine.seq ? mine.seq : null
}

export function lastPeerSeq(messages = []) {
  return messages.reduce((max, message) => (!message.mine && message.seq > max ? message.seq : max), 0)
}
