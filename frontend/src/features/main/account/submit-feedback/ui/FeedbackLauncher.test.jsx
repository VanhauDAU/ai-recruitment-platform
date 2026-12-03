import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import FeedbackLauncher from './FeedbackLauncher'

const api = vi.hoisted(() => ({ submitFeedback: vi.fn(() => Promise.resolve({})) }))
vi.mock('../api/submit-feedback.api', () => api)
vi.mock('@/entities/account/session', () => ({ useSession: () => ({ isAuthenticated: true, loading: false, user: null }) }))
vi.mock('@/entities/system/site-settings', () => ({ useSiteSettings: () => ({ siteName: 'ProCV' }) }))

describe('FeedbackLauncher', () => {
  it('opens the feedback form and reports a bug with the page and device context', async () => {
    window.history.pushState({}, '', '/viec-lam?search=python')
    render(<FeedbackLauncher />)

    fireEvent.click(screen.getByRole('button', { name: 'Góp ý & báo lỗi' }))
    fireEvent.click(await screen.findByRole('button', { name: '🐞 Báo lỗi' }))
    fireEvent.change(screen.getByPlaceholderText(/Bạn đang làm gì thì gặp lỗi/), {
      target: { value: 'Bấm Lưu CV trên điện thoại không phản hồi.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi phản hồi' }))

    await waitFor(() => expect(api.submitFeedback).toHaveBeenCalledTimes(1))
    const payload = api.submitFeedback.mock.calls[0][0]
    expect(payload).toMatchObject({
      category: 'bug',
      content: 'Bấm Lưu CV trên điện thoại không phản hồi.',
      page_url: '/viec-lam?search=python',
    })
    expect(payload.client_info).toMatchObject({
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      standalone: false,
    })
    expect(payload.client_info.user_agent).toBe(navigator.userAgent)
  })

  describe('robot đứng trên nút', () => {
    const wideScreen = (wide) => vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: wide && query === '(min-width: 1024px)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    const renderLauncher = (props) => render(<MemoryRouter><FeedbackLauncher {...props} /></MemoryRouter>)
    afterEach(() => vi.restoreAllMocks())

    it('hiện từ 1024px khi bật mascot', async () => {
      wideScreen(true)
      const { container } = renderLauncher({ mascot: true })
      await waitFor(() => expect(container.querySelector('.feedback-mascot .procv-mascot')).toBeInTheDocument())
    })

    it('không hiện khi tắt, khi màn hẹp hoặc ở trình soạn CV', async () => {
      wideScreen(false)
      const narrow = renderLauncher({ mascot: true })
      await Promise.resolve()
      expect(narrow.container.querySelector('.feedback-mascot')).toBeNull()
      narrow.unmount()

      wideScreen(true)
      expect(renderLauncher({ mascot: false }).container.querySelector('.feedback-mascot')).toBeNull()
      expect(renderLauncher({ mascot: true, placement: 'editor' }).container.querySelector('.feedback-mascot')).toBeNull()
    })
  })
})
