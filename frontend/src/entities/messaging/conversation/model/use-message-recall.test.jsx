import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { conversationKeys } from '../api/conversation.keys'
import { recallTimeLeft, useMessageRecall } from './use-message-recall'

const mocks = vi.hoisted(() => ({ recallMessage: vi.fn(), toastError: vi.fn() }))
vi.mock('../api/conversation.api', () => ({ recallMessage: mocks.recallMessage }))
vi.mock('@/shared/lib/toast', () => ({ toast: { error: mocks.toastError } }))

const key = conversationKeys.messages('employer', 'c1')
const message = { public_id: 'm1', seq: 2, mine: true, kind: 'text', body: 'Nhầm', created_at: '2026-12-04T08:00:00Z' }

function setup() {
  const client = new QueryClient()
  client.setQueryData(key, { messages: [{ public_id: 'm0', seq: 1 }, message], hasMore: false })
  const { result } = renderHook(() => useMessageRecall('employer', 'c1'), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  })
  return { recall: result.current, current: () => client.getQueryData(key).messages[1] }
}

describe('recallTimeLeft', () => {
  const sent = Date.parse(message.created_at)

  it('counts down from 60 seconds after sending', () => {
    expect(recallTimeLeft(message, sent + 15_000)).toBe(45_000)
    expect(recallTimeLeft(message, sent + 60_000)).toBe(0)
  })
})

describe('useMessageRecall', () => {
  beforeEach(() => {
    mocks.recallMessage.mockReset()
    mocks.toastError.mockReset()
  })

  it('replaces the bubble with the recalled copy from the server', async () => {
    mocks.recallMessage.mockResolvedValue({ ...message, body: '', recalled: true })
    const { recall, current } = setup()

    await act(() => recall(message))

    expect(mocks.recallMessage).toHaveBeenCalledWith('employer', 'c1', 'm1')
    expect(current()).toMatchObject({ recalled: true, body: '' })
  })

  it('keeps the message and shows why when the server refuses', async () => {
    mocks.recallMessage.mockRejectedValue({ response: { status: 403, data: { detail: 'Chỉ thu hồi được tin trong 60 giây sau khi gửi.' } } })
    const { recall, current } = setup()

    await act(() => recall(message))

    expect(current().body).toBe('Nhầm')
    expect(mocks.toastError).toHaveBeenCalledWith(expect.stringContaining('60 giây'))
  })
})
