import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HomeHeroMascot from './HomeHeroMascot'

vi.mock('@/entities/system/site-settings', () => ({ useSiteSettings: () => ({ siteName: 'ProCV' }) }))

const track = (container) => container.querySelector('.home-hero-mascot')
const mascot = (container) => container.querySelector('.procv-mascot')
const bubble = (container) => container.querySelector('.home-hero-mascot__bubble')

describe('HomeHeroMascot', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('tự diễn theo nhịp rồi lặn sang mép bên kia sau một vòng', () => {
    const { container } = render(<HomeHeroMascot />)
    expect(mascot(container)).toHaveAttribute('data-pose', 'wave')
    expect(track(container)).toHaveAttribute('data-side', 'left')

    act(() => vi.advanceTimersByTime(3800))
    expect(mascot(container)).toHaveAttribute('data-emotion', 'neutral')

    act(() => vi.advanceTimersByTime(3800 * 3))
    expect(track(container)).toHaveAttribute('data-side', 'right')
    expect(track(container)).toHaveAttribute('data-travelling', 'true')

    act(() => vi.advanceTimersByTime(2400))
    expect(track(container)).not.toHaveAttribute('data-travelling')
  })

  it('phản ứng với ô tìm kiếm: hỏi khi bấm vào, nghĩ khi gõ, giơ ngón cái khi dừng tay', () => {
    const { container, rerender } = render(<HomeHeroMascot searchFocused />)
    expect(mascot(container)).toHaveAttribute('data-gaze', 'down')
    expect(bubble(container)).toHaveTextContent('Bạn muốn tìm việc gì?')

    rerender(<HomeHeroMascot searchFocused keyword="Rea" />)
    expect(mascot(container)).toHaveAttribute('data-emotion', 'thinking')
    expect(bubble(container)).toBeNull()

    act(() => vi.advanceTimersByTime(900))
    expect(mascot(container)).toHaveAttribute('data-pose', 'thumbsUp')
    expect(bubble(container)).toHaveTextContent('Nhấn Enter để tìm nhé!')

    // Đang được chú ý thì không tự đổi nhịp hay bỏ đi.
    act(() => vi.advanceTimersByTime(3800 * 4))
    expect(track(container)).toHaveAttribute('data-side', 'left')
  })

  it('bấm vào thì nảy lên và nói lần lượt từng gợi ý', () => {
    const { container } = render(<HomeHeroMascot />)
    const rig = container.querySelector('.home-hero-mascot__rig')

    fireEvent.click(rig)
    expect(rig).toHaveAttribute('data-hopping', 'true')
    expect(bubble(container)).toHaveTextContent('trợ lý AI của ProCV')
    expect(container.querySelector('.procv-mascot__mouth-talk')).toBeInTheDocument()

    fireEvent.click(rig)
    expect(bubble(container)).toHaveTextContent('mình gợi ý ngay khi bạn gõ')

    act(() => vi.advanceTimersByTime(3600))
    expect(bubble(container)).toBeNull()
  })

  it('vẫy tay khi rê chuột vào', () => {
    const { container } = render(<HomeHeroMascot />)
    act(() => vi.advanceTimersByTime(3800))
    fireEvent.pointerEnter(container.querySelector('.home-hero-mascot__rig'))
    expect(mascot(container)).toHaveAttribute('data-pose', 'wave')
  })
})
