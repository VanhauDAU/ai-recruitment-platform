import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ConversationMediaPanel from './ConversationMediaPanel'

const useConversationMedia = vi.fn()

vi.mock('@/entities/messaging/conversation', () => ({
  useConversationMedia: (...args) => useConversationMedia(...args),
}))
vi.mock('../model/use-message-file', () => ({
  downloadMessageFile: vi.fn(),
  useMessageImageUrl: () => ({ url: 'blob:img-1', failed: false }),
}))

describe('ConversationMediaPanel', () => {
  it('lazily enables only the active tab and switches between images, files and links', () => {
    useConversationMedia.mockImplementation((_portal, _id, tab) => {
      if (tab === 'files') {
        return {
          isPending: false,
          hasNextPage: false,
          items: [{ public_id: 'msg_f1', kind: 'file', created_at: '2026-12-05T10:00:00Z', file: { name: 'JD.pdf', size: 2048 } }],
        }
      }
      if (tab === 'links') {
        return {
          isPending: false,
          hasNextPage: false,
          items: [{ public_id: 'msg_l1', url: 'https://procv.vn/jobs', href: 'https://procv.vn/jobs', host: 'procv.vn' }],
        }
      }
      return { isPending: false, hasNextPage: false, items: [] }
    })

    render(<ConversationMediaPanel portal="employer" conversationId="cnv_1" enabled />)

    expect(useConversationMedia).toHaveBeenCalledTimes(1)
    expect(useConversationMedia).toHaveBeenCalledWith('employer', 'cnv_1', 'images', { enabled: true })

    fireEvent.click(screen.getByRole('tab', { name: /tệp|files/i }))
    expect(useConversationMedia).toHaveBeenCalledWith('employer', 'cnv_1', 'files', { enabled: true })
    expect(screen.getByText('JD.pdf')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: /link|links/i }))
    expect(useConversationMedia).toHaveBeenCalledWith('employer', 'cnv_1', 'links', { enabled: true })
    expect(screen.getByText('procv.vn')).toBeTruthy()
  })
})
