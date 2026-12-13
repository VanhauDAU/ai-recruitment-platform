import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SOUND_PREFERENCE_KEY } from './sound-effects'

const gain = { connect: vi.fn(), gain: { setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() } }
const start = vi.fn()
const stop = vi.fn()
const sources = []

beforeEach(() => {
  vi.resetModules()
  start.mockClear()
  stop.mockClear()
  sources.length = 0
  gain.gain.setValueAtTime.mockClear()
  window.localStorage.removeItem(SOUND_PREFERENCE_KEY)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }))
  vi.stubGlobal('AudioContext', vi.fn(function MockAudioContext() {
    return {
      state: 'running',
      currentTime: 0,
      destination: {},
      resume: () => Promise.resolve(),
      decodeAudioData: () => Promise.resolve({ decoded: true }),
      createBufferSource: () => sources[sources.push({ connect: vi.fn(), start, stop }) - 1],
      createGain: () => gain,
    }
  }))
})

afterEach(() => vi.unstubAllGlobals())

test('plays the page-flip sound at its own volume, loading the file once', async () => {
  const { playSoundEffect } = await import('./sound-player')

  playSoundEffect('pageFlip')
  playSoundEffect('pageFlip')

  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('/audio/effects/page-flip.mp3')
  expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.35, 0)
})

test('stays silent when the user has muted sounds', async () => {
  window.localStorage.setItem(SOUND_PREFERENCE_KEY, 'off')
  const { playSoundEffect } = await import('./sound-player')

  playSoundEffect('pageFlip')

  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(fetch).not.toHaveBeenCalled()
  expect(start).not.toHaveBeenCalled()
})

test('a page turned by the book itself only plays once a tap has unlocked audio', async () => {
  const { playSoundEffect } = await import('./sound-player')

  playSoundEffect('pageFlip', { onlyIfUnlocked: true })
  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(fetch).not.toHaveBeenCalled()

  playSoundEffect('pageFlip')
  playSoundEffect('pageFlip', { onlyIfUnlocked: true })
  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
})

test('a tap while the unlock is armed lets later non-user sounds play', async () => {
  const { playSoundEffect, unlockSoundOnInteraction } = await import('./sound-player')
  const addListener = vi.spyOn(window, 'addEventListener')
  const disarm = unlockSoundOnInteraction()

  window.dispatchEvent(new Event('pointerdown'))
  expect(window.AudioContext).not.toHaveBeenCalled()
  addListener.mock.calls.find(([event]) => event === 'pointerup')[1]({ type: 'pointerup', isTrusted: true })
  playSoundEffect('message', { onlyIfUnlocked: true, getVolume: () => 0.25 })

  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining('procv-new-message'))
  expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.25, 0)
  disarm()
  addListener.mockRestore()
})

test('does not start a message sound if its volume is muted during decoding', async () => {
  const { playSoundEffect } = await import('./sound-player')
  const getVolume = vi.fn(() => 0)

  playSoundEffect('message', { getVolume })

  await vi.waitFor(() => expect(getVolume).toHaveBeenCalledTimes(1))
  expect(start).not.toHaveBeenCalled()
})

test('the AI scan sound loops until stopped, then fades out', async () => {
  const { loopSoundEffect } = await import('./sound-player')

  const stopLoop = loopSoundEffect('aiScan')

  await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
  expect(fetch).toHaveBeenCalledWith('/audio/effects/ai-scan.mp3')
  expect(sources[0].loop).toBe(true)
  stopLoop()
  expect(gain.gain.setTargetAtTime).toHaveBeenCalledWith(0, 0, expect.any(Number))
  expect(stop).toHaveBeenCalledTimes(1)
})

test('a loop stopped before its file loads never starts', async () => {
  const { loopSoundEffect } = await import('./sound-player')

  loopSoundEffect('aiScan')()

  await new Promise((resolve) => setTimeout(resolve, 0))
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(start).not.toHaveBeenCalled()
})
