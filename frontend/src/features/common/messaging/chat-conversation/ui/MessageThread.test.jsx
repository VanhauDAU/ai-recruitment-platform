import { render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import MessageThread from './MessageThread'

vi.mock('@/entities/messaging/conversation', () => ({
  seenMessageSeq: () => null,
  setActiveConversation: vi.fn(),
  systemMessageText: () => '',
  useMessageReaction: () => vi.fn(),
  useMessageRecall: () => vi.fn(),
  useSendMessage: () => ({ retry: vi.fn() }),
}))
vi.mock('../model/use-conversation-thread', () => ({
  useConversationThread: () => ({ messages: [], isPending: false, isSuccess: false, isError: false, hasMore: false }),
}))
vi.mock('../model/use-mark-read', () => ({ useMarkRead: vi.fn() }))

const conversation = { public_id: 'c1', can_send: true }

// Khung chat cao 300px chứa 1000px nội dung; scrollTop gán được như trình duyệt.
function fakeScrollBox(element) {
  let top = 0
  Object.defineProperty(element, 'scrollHeight', { configurable: true, value: 1000 })
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: 300 })
  Object.defineProperty(element, 'scrollTop', { configurable: true, get: () => top, set: (value) => { top = value } })
}

describe('MessageThread on a phone keyboard', () => {
  let resize
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback) { resize = callback }
      observe() {}
      disconnect() {}
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('stays on the latest message when the thread shrinks while pinned to the bottom', () => {
    const { getByRole } = render(<MessageThread portal="candidate" conversation={conversation} />)
    const thread = getByRole('log')
    fakeScrollBox(thread)

    thread.scrollTop = 700
    resize()
    expect(thread.scrollTop).toBe(1000)
  })

  it('leaves history alone on resize but jumps to the latest when the composer is focused', () => {
    const ref = createRef()
    const { getByRole } = render(<MessageThread ref={ref} portal="candidate" conversation={conversation} />)
    const thread = getByRole('log')
    fakeScrollBox(thread)

    thread.scrollTop = 700
    thread.dispatchEvent(new Event('scroll'))
    thread.scrollTop = 100
    thread.dispatchEvent(new Event('scroll'))
    resize()
    expect(thread.scrollTop).toBe(100)

    ref.current.scrollToLatest()
    expect(thread.scrollTop).toBe(1000)
  })

  it('keeps pinned when a scroll event lands after the keyboard shrank the thread', () => {
    const { getByRole } = render(<MessageThread portal="candidate" conversation={conversation} />)
    const thread = getByRole('log')
    fakeScrollBox(thread)

    thread.scrollTop = 700
    thread.dispatchEvent(new Event('scroll'))
    // Bàn phím mở: khung còn 100px, scrollTop giữ nguyên nên còn hở 200px.
    Object.defineProperty(thread, 'clientHeight', { configurable: true, value: 100 })
    thread.dispatchEvent(new Event('scroll'))
    resize()
    expect(thread.scrollTop).toBe(1000)
  })
})
