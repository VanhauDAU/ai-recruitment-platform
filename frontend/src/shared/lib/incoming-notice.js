import { useSyncExternalStore } from 'react'
import { isSoundOn, SILENT_TOAST_CLASS, SOUND_PREFERENCE_KEY, toastSoundOptions } from './sound-effects'
import { toast } from './toast'
import { m } from '@/shared/config/i18n'

const CLAIM_PREFIX = 'procv:notice-claim:'
const CLAIM_TTL_MS = 60_000
const HIDDEN_TAB_DELAY_MS = 400
const CLAIM_SETTLE_MS = 60
const tabId = Math.random().toString(36).slice(2)
const soundListeners = new Set()

function readStorage(key) {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

export function setNotificationSoundOn(on) {
  writeStorage(SOUND_PREFERENCE_KEY, on ? null : 'off')
  soundListeners.forEach((listener) => listener())
}

function subscribeSound(listener) {
  soundListeners.add(listener)
  const onStorage = (event) => event.key === SOUND_PREFERENCE_KEY && listener()
  window.addEventListener('storage', onStorage)
  return () => {
    soundListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

export function useNotificationSound() {
  const on = useSyncExternalStore(subscribeSound, isSoundOn, () => true)
  return [on, setNotificationSoundOn]
}

const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms) })

export async function claimNotice(id) {
  if (!id) return true
  const key = `${CLAIM_PREFIX}${id}`
  if (document.visibilityState !== 'visible') await wait(HIDDEN_TAB_DELAY_MS)
  if (readStorage(key)) return false
  if (!writeStorage(key, tabId)) return true
  await wait(CLAIM_SETTLE_MS)
  if (readStorage(key) !== tabId) return false
  window.setTimeout(() => writeStorage(key, null), CLAIM_TTL_MS)
  return true
}

function isInternalPath(path) {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')
}

export async function announceNotice({ id, title, path, onOpen, sound = 'incoming' }) {
  if (!(await claimNotice(id))) return false
  const soundOptions = sound && isSoundOn() ? toastSoundOptions(sound) : { className: SILENT_TOAST_CLASS }
  const action = onOpen && isInternalPath(path)
    ? { label: m.notification_open(), onClick: () => onOpen(path) }
    : undefined
  toast.info(title, { ...soundOptions, id, action, duration: 6_000 })
  return true
}
