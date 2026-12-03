import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CvCreatingDialog from './CvCreatingDialog'

describe('CvCreatingDialog', () => {
  afterEach(() => vi.useRealTimers())

  it('walks through the steps for the chosen source and stops at the last one', () => {
    vi.useFakeTimers()
    render(<CvCreatingDialog open source="sample" templateName="Thanh Lịch" />)
    expect(screen.getByRole('dialog', { name: 'Đang tạo CV cho bạn' })).toBeInTheDocument()
    expect(screen.getByText('Mẫu Thanh Lịch')).toBeInTheDocument()
    const current = () => document.querySelector('[aria-current="step"]').textContent
    expect(current()).toBe('Dựng khung CV theo mẫu')

    act(() => vi.advanceTimersByTime(1400))
    expect(current()).toBe('Điền nội dung gợi ý theo vị trí')
    act(() => vi.advanceTimersByTime(10_000))
    expect(current()).toBe('Mở trình chỉnh sửa CV')
  })

  it('renders nothing while not creating', () => {
    render(<CvCreatingDialog open={false} source="blank" templateName="Thanh Lịch" />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
