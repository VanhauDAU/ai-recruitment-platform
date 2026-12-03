import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RecallButton from './RecallButton'

const NOW = new Date('2026-12-04T08:00:00Z')
const message = { public_id: 'm1', mine: true, kind: 'text', created_at: '2026-12-04T07:59:30Z' }

describe('RecallButton', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => vi.useRealTimers())

  it('asks before unsending my message', () => {
    const onRecall = vi.fn()
    render(<RecallButton message={message} onRecall={onRecall} />)

    fireEvent.click(screen.getByRole('button', { name: 'Thu hồi' }))
    expect(screen.getByText(/Cả hai bên sẽ không xem được/)).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Thu hồi' }).at(-1))
    expect(onRecall).toHaveBeenCalledWith(message)
  })

  it('disappears once the 60-second window closes', () => {
    render(<RecallButton message={message} onRecall={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Thu hồi' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(30_000))
    expect(screen.queryByRole('button', { name: 'Thu hồi' })).toBeNull()
  })

  it('is never offered for the other side, pending, recalled or interview messages', () => {
    for (const other of [
      { ...message, mine: false },
      { ...message, public_id: null },
      { ...message, recalled: true },
      { ...message, kind: 'interview' },
    ]) {
      const { unmount } = render(<RecallButton message={other} onRecall={vi.fn()} />)
      expect(screen.queryByRole('button')).toBeNull()
      unmount()
    }
  })
})
