import { getMessageFile } from '@/entities/messaging/conversation'

const MAX_CACHED_BLOBS = 80
const cache = new Map()
const activeDownloads = new Map()

export function fileCacheKey(portal, conversationId, messageId) {
  return `${portal}:${conversationId}:${messageId}`
}

function touchEntry(key, entry) {
  cache.delete(key)
  cache.set(key, entry)
}

function evictOverflow() {
  if (cache.size <= MAX_CACHED_BLOBS) return
  for (const [key, entry] of cache) {
    if (cache.size <= MAX_CACHED_BLOBS) break
    if (entry.refs <= 0 && !entry.promise) {
      if (entry.url) URL.revokeObjectURL(entry.url)
      cache.delete(key)
    }
  }
}

export function peekMessageFileUrl(portal, conversationId, messageId) {
  if (!portal || !conversationId || !messageId) return ''
  const key = fileCacheKey(portal, conversationId, messageId)
  const entry = cache.get(key)
  if (!entry?.url) return ''
  touchEntry(key, entry)
  return entry.url
}

export function retainMessageFileUrl(portal, conversationId, messageId) {
  const key = fileCacheKey(portal, conversationId, messageId)
  let entry = cache.get(key)
  if (!entry) {
    entry = { url: '', refs: 0, promise: null }
    cache.set(key, entry)
  } else {
    touchEntry(key, entry)
  }
  entry.refs += 1

  let released = false
  const release = () => {
    if (released) return
    released = true
    const current = cache.get(key)
    if (!current) return
    current.refs = Math.max(0, current.refs - 1)
    evictOverflow()
  }

  if (entry.url) {
    return { promise: Promise.resolve(entry.url), release }
  }

  if (!entry.promise) {
    entry.promise = getMessageFile(portal, conversationId, messageId)
      .then((blob) => {
        const url = URL.createObjectURL(blob)
        entry.url = url
        entry.promise = null
        touchEntry(key, entry)
        evictOverflow()
        return url
      })
      .catch((error) => {
        entry.promise = null
        if (entry.refs <= 0 && !entry.url) cache.delete(key)
        throw error
      })
  }

  return { promise: entry.promise, release }
}

export function fetchMessageDownloadBlob(portal, conversationId, messageId) {
  const key = fileCacheKey(portal, conversationId, messageId)
  const existing = activeDownloads.get(key)
  if (existing) return existing
  const promise = getMessageFile(portal, conversationId, messageId, { download: true })
    .finally(() => activeDownloads.delete(key))
  activeDownloads.set(key, promise)
  return promise
}

export function clearMessageFileCache() {
  for (const entry of cache.values()) {
    if (entry.url) URL.revokeObjectURL(entry.url)
  }
  cache.clear()
  activeDownloads.clear()
}
