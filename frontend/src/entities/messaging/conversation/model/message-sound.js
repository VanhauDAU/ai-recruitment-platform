import { getRealtimeClock } from '@/shared/api/realtime-socket'
import { isSoundUnlocked, playSoundEffect } from '@/shared/lib/sound-player'

const BURST_MS = 1_500
const MAX_MESSAGE_AGE_MS = 15_000
const MAX_PLAY_DELAY_MS = 3_000
const ACCOUNT_STORE = 'accounts'
let database

function openSoundDatabase() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('procv-connect-sound', 1)
    request.onupgradeneeded = () => request.result.createObjectStore(ACCOUNT_STORE)
    request.onsuccess = () => {
      const connection = request.result
      connection.onversionchange = () => {
        connection.close()
        database = undefined
      }
      resolve(connection)
    }
    request.onerror = () => reject(request.error)
  }).catch(() => {
    database = undefined
    return null
  })
  return database
}

async function claimMessageSound(accountId, messageId, canPlay) {
  const connection = await openSoundDatabase()
  if (!connection || !canPlay()) return false

  // Read and write in the same transaction so two eligible tabs cannot claim the same burst.
  return new Promise((resolve) => {
    let claimed = false
    const transaction = connection.transaction(ACCOUNT_STORE, 'readwrite')
    const store = transaction.objectStore(ACCOUNT_STORE)
    const request = store.get(accountId)
    transaction.oncomplete = () => resolve(claimed)
    transaction.onabort = () => resolve(false)
    request.onsuccess = () => {
      if (!canPlay()) return
      const now = Date.now()
      const { lastPlayedAt = -Infinity, seen = [] } = request.result ?? {}
      const recent = seen.filter(([, receivedAt]) => now - receivedAt < MAX_MESSAGE_AGE_MS * 2)
      if (recent.some(([id]) => id === messageId)) return
      const inBurst = now - lastPlayedAt < BURST_MS
      store.put({
        lastPlayedAt: inBurst ? lastPlayedAt : now,
        seen: [...recent, [messageId, now]],
      }, accountId)
      claimed = !inBurst
    }
  })
}

export async function playIncomingMessageSound(message, accountId, getVolume) {
  if (!accountId || !message.public_id || !isSoundUnlocked() || !getVolume()) return
  const clock = getRealtimeClock()
  const createdAt = Date.parse(message.created_at)
  if (!clock || !Number.isFinite(createdAt) || createdAt < clock.subscribedAt
    || clock.now - createdAt > MAX_MESSAGE_AGE_MS) return

  const deadline = performance.now() + MAX_PLAY_DELAY_MS
  const volume = () => (
    isSoundUnlocked() && performance.now() < deadline ? getVolume() : 0
  )
  if (await claimMessageSound(accountId, message.public_id, volume).catch(() => false)) {
    playSoundEffect('message', { onlyIfUnlocked: true, getVolume: volume })
  }
}
