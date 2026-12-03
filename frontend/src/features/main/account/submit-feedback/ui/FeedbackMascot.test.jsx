import { act, fireEvent, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import FeedbackMascot from './FeedbackMascot'

const state = vi.hoisted(() => ({ session: null }))
vi.mock('@/entities/account/session', () => ({ useSession: () => state.session }))

const GREETED_KEY = 'procv_home_mascot_greeted'
const mascot = (container) => container.querySelector('.procv-mascot')
const bubble = (container) => container.querySelector('.feedback-mascot__bubble')

function renderAt(path, props = {}) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <FeedbackMascot bottom="2rem" onOpenFeedback={vi.fn()} {...props} />
    </MemoryRouter>,
  )
}

describe('FeedbackMascot', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 4, 20))
    state.session = { loading: false, user: { full_name: 'Lê Văn Hậu' }, isAuthenticated: true }
  })
  afterEach(() => {
    vi.useRealTimers()
    window.sessionStorage.clear()
  })

  it('lần đầu trong phiên: chào theo tên rồi nói gợi ý của trang, mỗi loại trang một lần', () => {
    const first = renderAt('/viec-lam')
    expect(bubble(first.container)).toBeNull()

    act(() => vi.advanceTimersByTime(1500))
    expect(bubble(first.container)).toHaveTextContent('Chào buổi tối, Hậu!')
    expect(mascot(first.container)).toHaveAttribute('data-pose', 'wave')

    act(() => vi.advanceTimersByTime(3200))
    expect(bubble(first.container)).toHaveTextContent('bộ lọc lương')

    act(() => vi.advanceTimersByTime(6000))
    expect(bubble(first.container)).toBeNull()
    first.unmount()

    // Cùng loại trang trong phiên: không chào, không nhắc lại.
    const again = renderAt('/viec-lam/tai/ha-noi')
    act(() => vi.advanceTimersByTime(1500))
    expect(bubble(again.container)).toBeNull()
  })

  it('trang chi tiết tin gợi ý xem độ phù hợp; chờ phiên đăng nhập tải xong', () => {
    window.sessionStorage.setItem(GREETED_KEY, '1')
    state.session = { loading: true, user: null, isAuthenticated: false }
    const view = renderAt('/viec-lam/react-dev-12')
    act(() => vi.advanceTimersByTime(3000))
    expect(bubble(view.container)).toBeNull()

    state.session = { loading: false, user: null, isAuthenticated: false }
    view.rerender(
      <MemoryRouter initialEntries={['/viec-lam/react-dev-12']}>
        <FeedbackMascot bottom="2rem" onOpenFeedback={vi.fn()} />
      </MemoryRouter>,
    )
    act(() => vi.advanceTimersByTime(1500))
    expect(bubble(view.container)).toHaveTextContent('Xem độ phù hợp')
  })

  it('trang trợ giúp: bấm bong bóng thì mở form góp ý', () => {
    window.sessionStorage.setItem(GREETED_KEY, '1')
    const onOpenFeedback = vi.fn()
    const { container } = renderAt('/tro-giup', { onOpenFeedback })
    act(() => vi.advanceTimersByTime(1500))
    const action = container.querySelector('button.feedback-mascot__bubble')
    expect(action).toHaveAttribute('tabindex', '-1')
    fireEvent.click(action)
    expect(onOpenFeedback).toHaveBeenCalledTimes(1)
  })

  it('bấm robot: nảy, gợi ý của trang đứng đầu, sau đó mời góp ý', () => {
    window.sessionStorage.setItem(GREETED_KEY, '1')
    window.sessionStorage.setItem('procv_feedback_mascot_tips', '["cv_templates"]')
    const onOpenFeedback = vi.fn()
    const { container } = renderAt('/mau-cv', { onOpenFeedback })
    const rig = container.querySelector('.feedback-mascot__rig')

    fireEvent.click(rig)
    expect(rig).toHaveAttribute('data-hopping', 'true')
    expect(bubble(container)).toHaveTextContent('Chọn một mẫu ưng ý')

    fireEvent.click(rig)
    fireEvent.click(container.querySelector('button.feedback-mascot__bubble'))
    expect(onOpenFeedback).toHaveBeenCalledTimes(1)
  })

  it('rê chuột lên nút góp ý thì robot nhìn xuống nút; rê lên robot thì vẫy tay', () => {
    window.sessionStorage.setItem(GREETED_KEY, '1')
    const view = renderAt('/chinh-sach-cookie', { launcherHovered: true })
    expect(mascot(view.container)).toHaveAttribute('data-gaze', 'down')

    view.unmount()
    const other = renderAt('/chinh-sach-cookie')
    fireEvent.pointerEnter(other.container.querySelector('.feedback-mascot__rig'))
    expect(mascot(other.container)).toHaveAttribute('data-pose', 'wave')
  })

  it('cuộn hết trang thì mời góp ý một lần', () => {
    window.sessionStorage.setItem(GREETED_KEY, '1')
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 4000 })
    const { container } = renderAt('/chinh-sach-cookie')

    window.scrollY = 4000 - window.innerHeight
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(32)
    })
    expect(bubble(container)).toHaveTextContent('Xem hết trang rồi!')
    delete document.documentElement.scrollHeight
  })
})
