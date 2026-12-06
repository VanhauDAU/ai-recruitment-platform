import { useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toast } from '@/shared/lib/toast'
import {
  fetchMessageDownloadBlob,
  peekMessageFileUrl,
  retainMessageFileUrl,
} from './message-file-cache'

export function useMessageImageUrl(portal, conversationId, message, { lazy = true } = {}) {
  const slotRef = useRef(null)
  const localFile = message.payload?.file
  const messageId = localFile ? '' : message.public_id
  const cachedUrl = messageId ? peekMessageFileUrl(portal, conversationId, messageId) : ''

  const [localUrl] = useState(() => (localFile ? URL.createObjectURL(localFile) : ''))
  const [visible, setVisible] = useState(() => (
    !lazy || Boolean(cachedUrl) || typeof IntersectionObserver === 'undefined'
  ))
  const [remote, setRemote] = useState(() => (
    cachedUrl ? { id: messageId, url: cachedUrl, failed: false } : { id: '', url: '', failed: false }
  ))

  useEffect(() => () => {
    if (localUrl) URL.revokeObjectURL(localUrl)
  }, [localUrl])

  useEffect(() => {
    if (!messageId || visible || cachedUrl) return undefined
    const element = slotRef.current
    if (!element || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '280px 0px' },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [cachedUrl, messageId, visible])

  useEffect(() => {
    if (!messageId || (!visible && !cachedUrl)) return undefined
    let cancelled = false
    const { promise, release } = retainMessageFileUrl(portal, conversationId, messageId)
    promise
      .then((url) => {
        if (!cancelled) setRemote({ id: messageId, url, failed: false })
      })
      .catch(() => {
        if (!cancelled) setRemote({ id: messageId, url: '', failed: true })
      })
    return () => {
      cancelled = true
      release()
    }
  }, [cachedUrl, conversationId, messageId, portal, visible])

  if (localUrl) return { ref: slotRef, url: localUrl, failed: false }
  if (cachedUrl) return { ref: slotRef, url: cachedUrl, failed: false }
  const current = remote.id === messageId ? remote : { url: '', failed: false }
  return { ref: slotRef, url: current.url, failed: current.failed }
}

export async function downloadMessageFile(portal, conversationId, message, filename) {
  if (!message?.public_id) return
  try {
    const blob = await fetchMessageDownloadBlob(portal, conversationId, message.public_id)
    triggerBlobDownload(blob, filename)
  } catch (error) {
    toast.error(getApiErrorMessage(error, m.connect_file_download_failed()))
  }
}
