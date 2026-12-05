export const DEFAULT_TOAST_SOUND = 'notification'

export const SOUND_PREFERENCE_KEY = 'procv:notification-sound'

export const SOUND_EFFECTS = Object.freeze({
  notification: Object.freeze({
    src: '/audio/effects/notification.mp3',
    toastClassName: 'app-toast--sound-notification',
    volume: 0.02,
  }),
  done: Object.freeze({
    src: '/audio/effects/done.mp3',
    toastClassName: 'app-toast--sound-done',
    volume: 0.2,
  }),
  incoming: Object.freeze({
    src: '/audio/effects/notification.mp3',
    toastClassName: 'app-toast--sound-incoming',
    volume: 0.35,
  }),
  message: Object.freeze({
    src: '/audio/effects/message.mp3',
    toastClassName: 'app-toast--sound-message',
    volume: 0.35,
    preload: false,
  }),
  messageInView: Object.freeze({
    src: '/audio/effects/message.mp3',
    toastClassName: 'app-toast--sound-message-in-view',
    volume: 0.15,
    preload: false,
    followsMute: true,
  }),
  celebrate: Object.freeze({
    src: '/audio/effects/celebrate.mp3',
    toastClassName: 'app-toast--sound-celebrate',
    volume: 0.2,
    preload: false,
    followsMute: true,
  }),
  pageFlip: Object.freeze({
    src: '/audio/effects/page-flip.mp3',
    toastClassName: 'app-toast--sound-page-flip',
    volume: 0.35,
    preload: false,
    followsMute: true,
  }),
  aiScan: Object.freeze({
    src: '/audio/effects/ai-scan.mp3',
    toastClassName: 'app-toast--sound-ai-scan',
    volume: 0.1,
    preload: false,
    followsMute: true,
  }),
  aiResult: Object.freeze({
    src: '/audio/effects/ai-result.mp3',
    toastClassName: 'app-toast--sound-ai-result',
    volume: 0.08,
    preload: false,
    followsMute: true,
  }),
  exportDone: Object.freeze({
    src: '/audio/effects/export-done.mp3',
    toastClassName: 'app-toast--sound-export-done',
    volume: 0.1,
    preload: false,
    followsMute: true,
  }),
})

export const SILENT_TOAST_CLASS = 'app-toast--silent'

export function isSoundOn() {
  try {
    return window.localStorage.getItem(SOUND_PREFERENCE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function getSoundEffect(name) {
  return SOUND_EFFECTS[name] || null
}

export function toastSoundOptions(name) {
  const effect = getSoundEffect(name)
  return effect ? { className: effect.toastClassName } : {}
}

export function getToastSoundName(toast) {
  if (toast.classList.contains(SILENT_TOAST_CLASS)) return null
  const matched = Object.entries(SOUND_EFFECTS).find(([, effect]) => (
    toast.classList.contains(effect.toastClassName)
  ))
  return matched?.[0] || DEFAULT_TOAST_SOUND
}
