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

export function playSoundBuffer(audioContext, buffer, volume) {
  if (!audioContext || audioContext.state !== 'running' || !buffer) return
  const source = audioContext.createBufferSource()
  const gain = audioContext.createGain()
  source.buffer = buffer
  gain.gain.setValueAtTime(volume, audioContext.currentTime)
  source.connect(gain)
  gain.connect(audioContext.destination)
  source.start()
}

let sharedContext = null
const sharedBuffers = new Map()

export function unlockSoundOnInteraction() {
  const unlock = () => {
    sharedContext ||= createAudioContext()
    if (sharedContext && sharedContext.state !== 'running') sharedContext.resume().catch(() => {})
  }
  window.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', unlock, { capture: true })
  return () => {
    window.removeEventListener('pointerdown', unlock, { capture: true })
    window.removeEventListener('keydown', unlock, { capture: true })
  }
}

export function playSoundEffect(name, { onlyIfUnlocked = false } = {}) {
  const effect = getSoundEffect(name)
  if (!effect || (effect.followsMute && !isSoundOn())) return
  if (onlyIfUnlocked && sharedContext?.state !== 'running') return
  sharedContext ||= createAudioContext()
  if (!sharedContext) return
  const ready = sharedContext.state === 'running' ? Promise.resolve() : sharedContext.resume().catch(() => {})
  if (!sharedBuffers.has(name)) {
    sharedBuffers.set(name, decodeSoundEffect(sharedContext, name).then((buffer) => {
      if (!buffer) sharedBuffers.delete(name)
      return buffer
    }))
  }
  Promise.all([ready, sharedBuffers.get(name)])
    .then(([, buffer]) => playSoundBuffer(sharedContext, buffer, effect.volume))
    .catch(() => {})
}
