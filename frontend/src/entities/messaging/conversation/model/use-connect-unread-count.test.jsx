import { renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestQueryClient } from '@/test/render-with-query-client'
import { QueryClientProvider } from '@tanstack/react-query'
import { setActiveConversation } from './active-conversation'
import { useConnectUnreadCount } from './use-connect-unread-count'

const mocks = vi.hoisted(() => ({ announceNotice: vi.fn(), claimNotice: vi.fn(), playSoundEffect: vi.fn(), handler: null }))
vi.mock('@/shared/lib/incoming-notice', () => ({ announceNotice: mocks.announceNotice, claimNotice: mocks.claimNotice }))
vi.mock('@/shared/lib/sound-player', () => ({ playSoundEffect: mocks.playSoundEffect }))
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
    mocks.playSoundEffect.mockReset()
    mocks.claimNotice.mockReset().mockResolvedValue(true)
  })

  it('announces an incoming message with the message sound', () => {
    renderHook(() => useConnectUnreadCount('candidate'), { wrapper })
    mocks.handler({
      type: 'chat.message.created',
      conversation: 'cv_1',
      message: { public_id: 'msg_1', kind: 'text', body: 'Chào bạn', mine: false },
    })

    expect(mocks.announceNotice).toHaveBeenCalledWith(expect.objectContaining({ id: 'msg_1', sound: 'message' }))
  })

  it('stays quiet for the user’s own messages', () => {
    renderHook(() => useConnectUnreadCount('candidate'), { wrapper })
    mocks.handler({ type: 'chat.message.created', conversation: 'cv_1', message: { public_id: 'msg_2', mine: true } })

    expect(mocks.announceNotice).not.toHaveBeenCalled()
  })

  it('only chimes softly, once per burst, for the conversation in view', async () => {
    const leave = setActiveConversation('cv_open')
    renderHook(() => useConnectUnreadCount('employer'), { wrapper })
    const send = (id) => mocks.handler({
      type: 'chat.message.created',
      conversation: 'cv_open',
      message: { public_id: id, kind: 'text', body: 'Hi', mine: false },
    })
    send('msg_3')
    send('msg_4')

    await vi.waitFor(() => expect(mocks.claimNotice).toHaveBeenCalledTimes(2))
    await vi.waitFor(() => expect(mocks.playSoundEffect).toHaveBeenCalledTimes(1))
    expect(mocks.playSoundEffect).toHaveBeenCalledWith('messageInView', { onlyIfUnlocked: true })
    expect(mocks.announceNotice).not.toHaveBeenCalled()
    leave()
  })
})
