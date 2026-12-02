import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReactionBadge, ReactionPicker } from './MessageReactions'

const message = { public_id: 'm1', my_reaction: '👍', peer_reaction: '❤️' }

describe('message reactions', () => {
  it('picks a reaction from the row and marks my current one', async () => {
    const onReact = vi.fn()
    render(<ReactionPicker message={message} onReact={onReact} />)

    fireEvent.click(screen.getByRole('button', { name: 'Thả cảm xúc' }))
    expect(await screen.findByRole('button', { name: 'Thích' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Cảm ơn' }))
    expect(onReact).toHaveBeenCalledWith(message, '🙏')
  })

  it('shows both sides and lets me remove mine; read-only without my reaction', () => {
    const onReact = vi.fn()
    const { rerender } = render(<ReactionBadge message={message} peerName="Connect Co" onReact={onReact} />)

    fireEvent.click(screen.getByRole('button', { name: /Connect Co: ❤️ · Bạn: 👍/ }))
    expect(onReact).toHaveBeenCalledWith(message, '👍')

    rerender(<ReactionBadge message={{ ...message, my_reaction: '' }} peerName="Connect Co" onReact={onReact} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.getByLabelText('Connect Co: ❤️')).toHaveTextContent('❤️')

    rerender(<ReactionBadge message={{ ...message, my_reaction: '', peer_reaction: '' }} onReact={onReact} />)
    expect(screen.queryByLabelText(/Connect Co/)).toBeNull()
  })
})
