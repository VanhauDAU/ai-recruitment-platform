import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PinnedBar from './PinnedBar'

describe('PinnedBar', () => {
  it('renders nothing when there are no pinned messages', () => {
    const { container } = render(<PinnedBar pinnedMessages={[]} counterpartName="Lan" canSend />)
    expect(container.firstChild).toBeNull()
  })

  it('jumps to the pinned message and allows unpinning when a single message is pinned', () => {
    const onJump = vi.fn()
    const onUnpin = vi.fn()
    render(
      <PinnedBar
        pinnedMessages={[{ public_id: 'msg_1', kind: 'text', mine: false, body: 'Lịch phỏng vấn thứ 5' }]}
        counterpartName="Lan"
        canSend
        onJump={onJump}
        onUnpin={onUnpin}
      />,
    )

    fireEvent.click(screen.getByText('Lịch phỏng vấn thứ 5'))
    expect(onJump).toHaveBeenCalledWith('msg_1')

    fireEvent.click(screen.getByRole('button', { name: /bỏ ghim|unpin/i }))
    expect(onUnpin).toHaveBeenCalledWith('msg_1', false)
  })

  it('shows a count trigger when multiple messages are pinned', () => {
    render(
      <PinnedBar
        pinnedMessages={[
          { public_id: 'msg_2', kind: 'text', mine: true, body: 'Tin ghim mới nhất' },
          { public_id: 'msg_1', kind: 'text', mine: false, body: 'Tin ghim cũ hơn' },
        ]}
        counterpartName="Lan"
        canSend
        onJump={vi.fn()}
        onUnpin={vi.fn()}
      />,
    )

    expect(screen.getByText('Tin ghim mới nhất')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
  })
})
