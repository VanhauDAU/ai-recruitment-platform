import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoadingState from './LoadingState'

describe('LoadingState', () => {
  afterEach(() => vi.useRealTimers())

  it('keeps the skeleton for quick loads and shows the running mascot once the wait is long', () => {
    vi.useFakeTimers()
    render(<LoadingState delay={600} label="Đang tải CV…" fallback={<p>khung xám</p>} />)

    expect(screen.getByText('khung xám')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(600))

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải CV…')
    expect(screen.getByRole('status').querySelector('img')).toHaveAttribute('src', expect.stringContaining('/images/loading/procv-loader'))
    expect(screen.queryByText('khung xám')).not.toBeInTheDocument()
  })

  it('shows the mascot right away without a delay', () => {
    render(<LoadingState />)
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải, chờ chút nhé…')
  })
})
