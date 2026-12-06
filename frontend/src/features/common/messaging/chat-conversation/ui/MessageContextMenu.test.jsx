import { describe, expect, it, vi } from 'vitest'
import { buildMessageActions } from '../lib/message-actions'

describe('buildMessageActions', () => {
  it('returns reply, copy, pin and recall for a fresh own text message', () => {
    const message = {
      public_id: 'msg_1',
      kind: 'text',
      mine: true,
      body: 'Xin chào',
      pinned: false,
      created_at: new Date().toISOString(),
    }
    const items = buildMessageActions({
      message,
      canSend: true,
      onReply: vi.fn(),
      onPin: vi.fn(),
      onRecall: vi.fn(),
    })

    expect(items.map((item) => item.key)).toEqual(['reply', 'copy', 'pin', 'sep-recall', 'recall'])
  })

  it('omits actions for recalled or erased messages', () => {
    expect(buildMessageActions({
      message: { public_id: 'msg_1', kind: 'text', mine: true, body: '', recalled: true },
      canSend: true,
      onReply: vi.fn(),
      onPin: vi.fn(),
      onRecall: vi.fn(),
    })).toEqual([])
  })

  it('toggles pin action label and omits recall for peer messages', () => {
    const onPin = vi.fn()
    const items = buildMessageActions({
      message: { public_id: 'msg_2', kind: 'image', mine: false, pinned: true, created_at: new Date().toISOString() },
      canSend: true,
      onReply: vi.fn(),
      onPin,
      onRecall: vi.fn(),
    })

    expect(items.map((item) => item.key)).toEqual(['reply', 'pin'])
    items.find((item) => item.key === 'pin').onSelect()
    expect(onPin).toHaveBeenCalledWith('msg_2', false)
  })
})
