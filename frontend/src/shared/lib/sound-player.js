import { getSoundEffect, isSoundOn } from './sound-effects'

// Phát hiệu ứng ngắn qua Web Audio: chỉnh âm lượng bằng GainNode vì Safari iOS bỏ qua
// `volume` của thẻ <audio>. Dùng chung cho lớp toast (ToastSoundEffect) và hiệu ứng UI.

export function createAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext
  return AudioContext ? new AudioContext() : null
}

/** Tải và giải mã tệp của một hiệu ứng; trả về null khi không tải được. */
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

/**
 * Mở khoá âm thanh ở mỗi lần chạm/gõ phím khi còn gắn, để lần phát `onlyIfUnlocked` về sau
 * (không do người dùng bấm, ví dụ tin nhắn vừa đến) có tiếng. Trả về hàm gỡ, hợp với useEffect.
 */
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

/**
 * Phát một hiệu ứng UI. Lần đầu phải gọi trong handler click/chạm để trình duyệt cho mở âm
 * thanh; `onlyIfUnlocked` cho lần phát không do người dùng bấm (ví dụ sách tự lật): chỉ phát
 * khi âm thanh đã được mở khoá trước đó. Tải ở lần phát đầu; tôn trọng công tắc tắt chuông
 * với hiệu ứng `followsMute`. Không bao giờ ném lỗi ra luồng gọi.
 */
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
