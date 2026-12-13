// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { playIncomingMessageSound } from './message-sound'

const mocks = vi.hoisted(() => ({
  clock: vi.fn(),
  isUnlocked: vi.fn(),
  play: vi.fn(),
}))
vi.mock('@/shared/api/realtime-socket', () => ({ getRealtimeClock: mocks.clock }))
vi.mock('@/shared/lib/sound-player', () => ({ isSoundUnlocked: mocks.isUnlocked, playSoundEffect: mocks.play }))

describe('incoming message sound', () => {
  const start = Date.parse('2026-12-12T12:00:00Z')
  const message = { public_id: 'msg_1', created_at: new Date(start + 1).toISOString() }

  beforeEach(() => {
    mocks.play.mockClear()
    mocks.clock.mockReset().mockReturnValue({ subscribedAt: start, now: start + 1000 })
    mocks.isUnlocked.mockReset().mockReturnValue(true)
  })

  it('does not try to load audio or claim a sound for historical or invalid messages', async () => {
    const getVolume = vi.fn(() => 0.5)
    for (const created_at of [undefined, 'invalid', new Date(start - 1).toISOString()]) {
      await playIncomingMessageSound({ ...message, created_at }, 'user_1', getVolume)
    }
    mocks.clock.mockReturnValue({ subscribedAt: start, now: start + 16_000 })
    await playIncomingMessageSound(message, 'user_1', getVolume)
    expect(mocks.play).not.toHaveBeenCalled()
    expect(getVolume).toHaveBeenCalledTimes(4)
  })

  it('does no realtime or audio work when the tab has not unlocked audio or has muted it', async () => {
    mocks.isUnlocked.mockReturnValueOnce(false)
    await playIncomingMessageSound(message, 'user_1', () => 0.5)
    await playIncomingMessageSound(message, 'user_1', () => 0)
    expect(mocks.clock).not.toHaveBeenCalled()
    expect(mocks.play).not.toHaveBeenCalled()
  })
})
