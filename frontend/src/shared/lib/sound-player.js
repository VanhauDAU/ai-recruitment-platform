import { getSoundEffect, isSoundOn } from './sound-effects'

export function createAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  return AudioContext ? new AudioContext() : null
}

export function decodeSoundEffect(audioContext, name) {
  const effect = getSoundEffect(name)
  if (!effect || !audioContext) return Promise.resolve(null)
  return fetch(effect.src)
    .then((response) => {
      if (!response.ok) throw new Error(`Could not load sound effect: ${name}`)
      return response.arrayBuffer()
    })
    .then((audioData) => audioContext.decodeAudioData(audioData))
    .catch(() => null)
}

const FADE_OUT_SECONDS = 0.25

export function playSoundBuffer(audioContext, buffer, volume, { loop = false } = {}) {
  if (!audioContext || audioContext.state !== 'running' || !buffer) return null
  const source = audioContext.createBufferSource()
  const gain = audioContext.createGain()
  source.buffer = buffer
  source.loop = loop
  gain.gain.setValueAtTime(volume, audioContext.currentTime)
  source.connect(gain)
  gain.connect(audioContext.destination)
  source.start()
  return () => {
    const now = audioContext.currentTime
    gain.gain.setTargetAtTime(0, now, FADE_OUT_SECONDS / 3)
    source.stop(now + FADE_OUT_SECONDS)
  }
}

let sharedContext = null
const sharedBuffers = new Map()
let unlockListeners = 0

function unlock(event) {
  if (!event.isTrusted || (event.type === 'pointerdown' && event.pointerType !== 'mouse')) return
  sharedContext ||= createAudioContext()
  if (sharedContext && sharedContext.state !== 'running') sharedContext.resume().catch(() => {})
}

const ACTIVATION_EVENTS = ['pointerdown', 'pointerup', 'keydown', 'click']

export function unlockSoundOnInteraction() {
  unlockListeners += 1
  if (unlockListeners === 1) {
    for (const event of ACTIVATION_EVENTS) window.addEventListener(event, unlock, { capture: true, passive: true })
  }
  return () => {
    unlockListeners -= 1
    if (!unlockListeners) {
      for (const event of ACTIVATION_EVENTS) window.removeEventListener(event, unlock, { capture: true })
    }
  }
}

export function isSoundUnlocked() {
  return sharedContext?.state === 'running'
}

function loadSharedSound(name, { onlyIfUnlocked = false } = {}) {
  const effect = getSoundEffect(name)
  if (!effect || (effect.followsMute && !isSoundOn())) return null
  if (onlyIfUnlocked && sharedContext?.state !== 'running') return null
  sharedContext ||= createAudioContext()
  if (!sharedContext) return null
  const ready = sharedContext.state === 'running' ? Promise.resolve() : sharedContext.resume().catch(() => {})
  if (!sharedBuffers.has(name)) {
    sharedBuffers.set(name, decodeSoundEffect(sharedContext, name).then((buffer) => {
      if (!buffer) sharedBuffers.delete(name)
      return buffer
    }))
  }
  return Promise.all([ready, sharedBuffers.get(name)]).then(([, buffer]) => ({ buffer, effect }))
}

/** Gọi trong handler click để mở khóa audio (Safari) và tải sẵn file trước khi phát. */
export function preloadSoundEffect(name) {
  loadSharedSound(name)?.catch(() => {})
}

export function playSoundEffect(name, { getVolume, ...options } = {}) {
  loadSharedSound(name, options)
    ?.then(({ buffer, effect }) => {
      const volume = getVolume ? getVolume() : effect.volume
      if (volume > 0) playSoundBuffer(sharedContext, buffer, volume)
    })
    .catch(() => {})
}

/** Phát lặp tới khi gọi hàm trả về (nhỏ dần rồi tắt); hợp làm cleanup của useEffect. */
export function loopSoundEffect(name) {
  let stopped = false
  let stop = null
  loadSharedSound(name)
    ?.then(({ buffer, effect }) => {
      if (!stopped) stop = playSoundBuffer(sharedContext, buffer, effect.volume, { loop: true })
    })
    .catch(() => {})
  return () => {
    stopped = true
    stop?.()
  }
}
