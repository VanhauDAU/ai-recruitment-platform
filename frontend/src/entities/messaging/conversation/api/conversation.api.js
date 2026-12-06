import api from '@/shared/api/client'

const base = (portal) => `/${portal}/conversations`
const messagesPath = (portal, publicId) => `${base(portal)}/${publicId}/messages/`

export async function getConversations(portal, { q = '', unread = false, label = '', page = 1 } = {}) {
  const { data } = await api.get(`${base(portal)}/`, {
    params: { q: q || undefined, unread: unread || undefined, label: label || undefined, page },
  })
  return data
}

export async function startConversation(portal, payload) {
  const { data } = await api.post(`${base(portal)}/`, payload)
  return data
}

export async function getConversationUnreadCount(portal) {
  const { data } = await api.get(`${base(portal)}/unread-count/`)
  return data
}

export async function getConversationsPresence(portal, ids = []) {
  if (!ids.length) return {}
  const { data } = await api.get(`${base(portal)}/presence/`, { params: { ids: ids.slice(0, 30).join(',') } })
  return data
}

export async function getConversation(portal, publicId) {
  const { data } = await api.get(`${base(portal)}/${publicId}/`)
  return data
}

export async function getConversationMessages(portal, publicId, { before, after, limit = 30 } = {}) {
  const { data } = await api.get(messagesPath(portal, publicId), { params: { before, after, limit } })
  return data
}

export async function sendConversationMessage(portal, publicId, { file, ...payload }) {
  if (file) {
    const form = new FormData()
    form.append('client_id', payload.client_id)
    form.append('file', file)
    if (payload.reply_to) form.append('reply_to', payload.reply_to)
    const { data } = await api.post(messagesPath(portal, publicId), form)
    return data
  }
  const { data } = await api.post(messagesPath(portal, publicId), payload)
  return data
}

export async function reactToMessage(portal, publicId, messageId, emoji) {
  const { data } = await api.post(`${base(portal)}/${publicId}/messages/${messageId}/reaction/`, { emoji })
  return data
}

export async function recallMessage(portal, publicId, messageId) {
  const { data } = await api.post(`${base(portal)}/${publicId}/messages/${messageId}/recall/`)
  return data
}

export async function pinMessage(portal, publicId, messageId, pinned = true) {
  const { data } = await api.post(`${base(portal)}/${publicId}/messages/${messageId}/pin/`, { pinned })
  return data
}

export async function getConversationMedia(portal, publicId, { tab, before, limit = 30 }) {
  const { data } = await api.get(`${base(portal)}/${publicId}/media/`, { params: { tab, before, limit } })
  return data
}

export async function markConversationRead(portal, publicId, seq) {
  await api.post(`${base(portal)}/${publicId}/read/`, { seq })
}

export async function clearConversation(portal, publicId) {
  await api.post(`${base(portal)}/${publicId}/clear/`)
}

export async function setConversationBlocked(portal, publicId, blocked) {
  const { data } = await api.post(`${base(portal)}/${publicId}/block/`, { blocked })
  return data
}

export async function getMessageFile(portal, publicId, messageId, { download = false } = {}) {
  const { data } = await api.get(`${base(portal)}/${publicId}/messages/${messageId}/file/`, {
    params: download ? { download: 1 } : undefined,
    responseType: 'blob',
  })
  return data
}

export async function requestMessageCvExport(publicId, messageId) {
  const { data } = await api.post(`${base('employer')}/${publicId}/messages/${messageId}/cv-export/`)
  return data
}

export async function getMessageCvExport(publicId, messageId, exportId) {
  const { data } = await api.get(`${base('employer')}/${publicId}/messages/${messageId}/cv-export/${exportId}/`)
  return data
}

export async function downloadMessageCvExport(downloadUrl) {
  const { data } = await api.get(downloadUrl, { responseType: 'blob' })
  return data
}

export async function getConnectAppliedJobs() {
  const { data } = await api.get(`${base('candidate')}/applied-jobs/`)
  return data
}

export async function getShareableCvs() {
  const { data } = await api.get(`${base('candidate')}/shareable-cvs/`)
  return data
}

export async function getShareableJobs() {
  const { data } = await api.get(`${base('employer')}/shareable-jobs/`)
  return data
}

export async function getConversationLabels(portal) {
  const { data } = await api.get(`${base(portal)}/labels/`)
  return data
}

export async function createConversationLabel(portal, payload) {
  const { data } = await api.post(`${base(portal)}/labels/`, payload)
  return data
}

export async function updateConversationLabel(portal, labelId, payload) {
  const { data } = await api.patch(`${base(portal)}/labels/${labelId}/`, payload)
  return data
}

export async function deleteConversationLabel(portal, labelId) {
  await api.delete(`${base(portal)}/labels/${labelId}/`)
}

export async function setConversationLabels(portal, publicId, labelIds) {
  const { data } = await api.put(`${base(portal)}/${publicId}/labels/`, { labels: labelIds })
  return data
}
