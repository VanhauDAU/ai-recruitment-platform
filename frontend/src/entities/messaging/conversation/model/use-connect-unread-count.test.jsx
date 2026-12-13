import { renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestQueryClient } from '@/test/render-with-query-client'
import { QueryClientProvider } from '@tanstack/react-query'
import { setActiveConversation } from './active-conversation'
import { useConnectUnreadCount } from './use-connect-unread-count'

const mocks = vi.hoisted(() => ({ announceNotice: vi.fn(), playIncomingMessageSound: vi.fn(), handler: null }))
vi.mock('@/shared/lib/incoming-notice', () => ({ announceNotice: mocks.announceNotice }))
vi.mock('./message-sound', () => ({ playIncomingMessageSound: mocks.playIncomingMessageSound }))
vi.mock('@/shared/lib/sound-player', () => ({ unlockSoundOnInteraction: vi.fn() }))
vi.mock('@/shared/api/use-realtime', () => ({
  useRealtimeOpen: () => true,
  useRealtimeEvents: (handler) => { mocks.handler = handler },
}))
vi.mock('../api/conversation.api', () => ({ getConversationUnreadCount: vi.fn(() => Promise.resolve({ count: 0 })) }))

function wrapper({ children }) {
  return (
    <QueryClientProvider client={createTestQueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe('useConnectUnreadCount', () => {
  beforeEach(() => {
    mocks.announceNotice.mockReset()
    mocks.playIncomingMessageSound.mockReset()
  })

  it('routes audio separately from the toast of an incoming message', () => {
    const user = { public_id: 'candidate_1', message_sound_volume: 30 }
    renderHook(() => useConnectUnreadCount('candidate', { user }), { wrapper })
    const message = { public_id: 'msg_1', kind: 'text', body: 'Chào bạn', mine: false }
    mocks.handler({
      type: 'chat.message.created',
      conversation: 'cv_1',
      message,
    })

    expect(mocks.announceNotice).toHaveBeenCalledWith(expect.objectContaining({ id: 'msg_1', sound: null }))
    expect(mocks.playIncomingMessageSound).toHaveBeenCalledWith(message, user.public_id, expect.any(Function))
    expect(mocks.playIncomingMessageSound.mock.calls[0][2]()).toBe(0.3)
  })

  it('stays quiet for the user’s own messages', () => {
    renderHook(() => useConnectUnreadCount('candidate'), { wrapper })
    mocks.handler({ type: 'chat.message.created', conversation: 'cv_1', message: { public_id: 'msg_2', mine: true } })

    expect(mocks.announceNotice).not.toHaveBeenCalled()
    expect(mocks.playIncomingMessageSound).not.toHaveBeenCalled()
  })

  it('rings through the same path for a conversation in view, without a toast', () => {
    const leave = setActiveConversation('cv_open')
    renderHook(() => useConnectUnreadCount('employer'), { wrapper })
    const send = (id) => mocks.handler({
      type: 'chat.message.created',
      conversation: 'cv_open',
      message: { public_id: id, kind: 'text', body: 'Hi', mine: false },
    })
    send('msg_3')
    send('msg_4')

    expect(mocks.playIncomingMessageSound).toHaveBeenCalledTimes(2)
    expect(mocks.announceNotice).not.toHaveBeenCalled()
    leave()
  })

  it.each([
    { message_sound_enabled: false },
    { message_sound_do_not_disturb: true },
    { message_sound_volume: 0 },
  ])('applies changes to sound settings during playback setup (%j)', (preferences) => {
    const user = { public_id: 'candidate_1' }
    const { rerender, unmount } = renderHook(
      (current) => useConnectUnreadCount('candidate', { user: current }),
      { wrapper, initialProps: user },
    )
    mocks.handler({
      type: 'chat.message.created',
      conversation: 'cv_1',
      message: { public_id: 'msg_1', kind: 'text', body: 'Hi', mine: false },
    })
    const getVolume = mocks.playIncomingMessageSound.mock.calls[0][2]
    expect(getVolume()).toBe(0.5)
    rerender({ ...user, ...preferences })
    expect(getVolume()).toBe(0)
    rerender({ public_id: 'candidate_2' })
    expect(getVolume()).toBe(0)
    unmount()
    expect(getVolume()).toBe(0)
  })

  it('never passes reconnect, read or message update events to the audio path', () => {
    renderHook(() => useConnectUnreadCount('candidate'), { wrapper })
    const message = { public_id: 'msg_1', mine: false }
    for (const type of ['connected', 'chat.read', 'chat.message.updated']) mocks.handler({ type, message })
    expect(mocks.playIncomingMessageSound).not.toHaveBeenCalled()
  })
})
