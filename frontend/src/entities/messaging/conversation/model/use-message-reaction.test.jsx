import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { conversationKeys } from '../api/conversation.keys'
import { useMessageReaction } from './use-message-reaction'

const mocks = vi.hoisted(() => ({ reactToMessage: vi.fn(), toastError: vi.fn() }))
vi.mock('../api/conversation.api', () => ({ reactToMessage: mocks.reactToMessage }))
vi.mock('@/shared/lib/toast', () => ({ message: { error: mocks.toastError } }))

const key = conversationKeys.messages('candidate', 'c1')
const message = { public_id: 'm1', seq: 2, my_reaction: '👍', peer_reaction: '' }

function setup() {
  // gcTime mặc định: cache luồng không có observer vẫn còn để đọc lại.
  const client = new QueryClient()
  client.setQueryData(key, { messages: [{ public_id: 'm0', seq: 1 }, message], hasMore: false })
  const { result } = renderHook(() => useMessageReaction('candidate', 'c1'), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
  const reaction = () => client.getQueryData(key).messages[1].my_reaction
  return { react: result.current, reaction }
}

describe('useMessageReaction', () => {
  beforeEach(() => {
    mocks.reactToMessage.mockReset()
    mocks.toastError.mockReset()
  })

  it('switches my reaction at once and removes it when the same emoji is picked again', async () => {
    mocks.reactToMessage.mockResolvedValue({})
    const { react, reaction } = setup()

    await act(() => react(message, '❤️'))
    expect(reaction()).toBe('❤️')
    expect(mocks.reactToMessage).toHaveBeenLastCalledWith('candidate', 'c1', 'm1', '❤️')

    await act(() => react(message, '👍'))
    expect(reaction()).toBe('')
    expect(mocks.reactToMessage).toHaveBeenLastCalledWith('candidate', 'c1', 'm1', '')
  })

  it('restores the previous reaction and warns when the request fails', async () => {
    mocks.reactToMessage.mockRejectedValue(new Error('offline'))
    const { react, reaction } = setup()

    await act(() => react(message, '😮'))
    expect(reaction()).toBe('👍')
    expect(mocks.toastError).toHaveBeenCalledTimes(1)
  })
})
