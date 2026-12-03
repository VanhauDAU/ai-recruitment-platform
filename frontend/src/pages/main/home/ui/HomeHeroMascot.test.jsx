import { act, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import HomeHeroMascot from './HomeHeroMascot'

const state = vi.hoisted(() => ({ session: null, history: [] }))

vi.mock('@/entities/system/site-settings', () => ({ useSiteSettings: () => ({ siteName: 'ProCV' }) }))
vi.mock('@/entities/account/session', () => ({ useSession: () => state.session }))
vi.mock('@/features/main/job/search-jobs', () => ({ getHistory: () => state.history }))

const GREETED_KEY = 'procv_home_mascot_greeted'
const track = (container) => container.querySelector('.home-hero-mascot')
const mascot = (container) => container.querySelector('.procv-mascot')
const bubble = (container) => container.querySelector('.home-hero-mascot__bubble')
const renderMascot = (props = {}) => {
  const result = render(<HomeHeroMascot {...props} />, { wrapper: MemoryRouter })
  return { ...result, rerender: (next) => result.rerender(<HomeHeroMascot {...next} />) }
}

describe('HomeHeroMascot', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 8))
    state.session = { loading: false, user: { full_name: 'Lê Văn Hậu' }, isAuthenticated: true }
    state.history = []
    window.sessionStorage.setItem(GREETED_KEY, '1')
  })
  afterEach(() => {
    vi.useRealTimers()
    window.sessionStorage.clear()
  })

  it('tự diễn theo nhịp rồi lặn sang mép bên kia sau một vòng', () => {
    const { container } = renderMascot()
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
    const { container, rerender } = renderMascot({ searchFocused: true })
    expect(mascot(container)).toHaveAttribute('data-gaze', 'down')
    expect(bubble(container)).toHaveTextContent('Bạn muốn tìm việc gì?')

    rerender({ searchFocused: true, keyword: 'Rea' })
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
    const { container } = renderMascot()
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
    const { container } = renderMascot()
    act(() => vi.advanceTimersByTime(3800))
    fireEvent.pointerEnter(container.querySelector('.home-hero-mascot__rig'))
    expect(mascot(container)).toHaveAttribute('data-pose', 'wave')
  })

  it('lần đầu trong phiên: chào theo tên rồi mời xem việc phù hợp, sau đó im', () => {
    window.sessionStorage.clear()
    const summary = { status: 'ready', total: 12, href: '/tai-khoan/viec-lam-phu-hop' }
    const { container } = renderMascot({ summary })
    expect(bubble(container)).toBeNull()

    act(() => vi.advanceTimersByTime(700))
    expect(bubble(container)).toHaveTextContent('Chào buổi sáng, Hậu!')
    expect(window.sessionStorage.getItem(GREETED_KEY)).toBe('1')

    act(() => vi.advanceTimersByTime(3200))
    const link = container.querySelector('a.home-hero-mascot__bubble')
    expect(link).toHaveTextContent('Có 12 việc hợp với CV của bạn')
    expect(link).toHaveAttribute('href', '/tai-khoan/viec-lam-phu-hop')
    expect(link).toHaveAttribute('tabindex', '-1')

    // Rê chuột lên lời mời thì giữ nguyên để kịp bấm.
    fireEvent.pointerEnter(link)
    act(() => vi.advanceTimersByTime(10_000))
    expect(bubble(container)).toBeInTheDocument()
    fireEvent.pointerLeave(link)
    act(() => vi.advanceTimersByTime(7000))
    expect(bubble(container)).toBeNull()
  })

  it('chờ phiên đăng nhập tải xong mới chào, và chỉ chào một lần mỗi phiên', () => {
    window.sessionStorage.clear()
    state.session = { loading: true, user: null, isAuthenticated: false }
    const first = renderMascot()
    act(() => vi.advanceTimersByTime(2000))
    expect(bubble(first.container)).toBeNull()

    state.session = { loading: false, user: { full_name: 'Trần An' }, isAuthenticated: true }
    first.rerender({})
    act(() => vi.advanceTimersByTime(700))
    expect(bubble(first.container)).toHaveTextContent('Chào buổi sáng, An!')
    first.unmount()

    const again = renderMascot()
    act(() => vi.advanceTimersByTime(700))
    expect(bubble(again.container)).toBeNull()
  })

  it('mời tìm tiếp từ khóa lần trước; bấm vào thì tìm lại', () => {
    window.sessionStorage.clear()
    state.history = [{ q: 'React', by: 'company' }]
    const onResumeSearch = vi.fn()
    const { container } = renderMascot({ onResumeSearch })

    act(() => vi.advanceTimersByTime(700))
    act(() => vi.advanceTimersByTime(3200))
    const action = container.querySelector('button.home-hero-mascot__bubble')
    expect(action).toHaveTextContent('Tìm tiếp “React” nhé?')
    fireEvent.click(action)
    expect(onResumeSearch).toHaveBeenCalledWith('React', 'company')
  })

  it('khách bấm vào robot thì lời mời đăng nhập đứng đầu danh sách gợi ý', () => {
    state.session = { loading: false, user: null, isAuthenticated: false }
    const { container } = renderMascot()
    fireEvent.click(container.querySelector('.home-hero-mascot__rig'))
    expect(container.querySelector('a.home-hero-mascot__bubble')).toHaveAttribute('href', '/dang-nhap')
  })

  it('đội mũ Noel trong tháng 12', () => {
    expect(renderMascot().container.querySelector('.procv-mascot__hat')).toBeNull()

    vi.setSystemTime(new Date(2026, 11, 1, 9))
    const { container } = renderMascot()
    expect(container.querySelector('.procv-mascot__head .procv-mascot__hat--santa')).toHaveAttribute(
      'src',
      expect.stringContaining('robot-prop-santa-hat.webp'),
    )
  })
})
