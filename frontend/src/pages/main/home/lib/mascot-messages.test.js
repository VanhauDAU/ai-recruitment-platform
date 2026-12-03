import { describe, expect, it } from 'vitest'
import { LOGIN_PATH, pickNudge } from './mascot-messages'

describe('mascot-messages', () => {
  it('chọn lời mời theo thứ tự: việc phù hợp → thiết lập → tìm lại → đăng nhập', () => {
    const lastSearch = { q: 'Lập trình viên React', by: 'title' }
    const ready = { status: 'ready', total: 1234, href: '/tai-khoan/viec-lam-phu-hop' }

    expect(pickNudge({ summary: ready, lastSearch, isAuthenticated: true })).toEqual({
      text: 'Có 1.234 việc hợp với CV của bạn, xem ngay nhé!',
      href: '/tai-khoan/viec-lam-phu-hop',
    })
    expect(pickNudge({ summary: { ...ready, status: 'preferences_required' }, lastSearch, isAuthenticated: true }))
      .toMatchObject({ href: '/tai-khoan/viec-lam-phu-hop' })
    expect(pickNudge({ summary: { ...ready, total: 0 }, lastSearch, isAuthenticated: true })).toEqual({
      text: 'Tìm tiếp “Lập trình viên React” nhé?',
      search: { q: 'Lập trình viên React', by: 'title' },
    })
    expect(pickNudge({ summary: null, lastSearch: null, isAuthenticated: false })).toMatchObject({ href: LOGIN_PATH })
    expect(pickNudge({ summary: null, lastSearch: null, isAuthenticated: true })).toBeNull()
  })

  it('rút gọn từ khóa dài trong lời mời tìm lại', () => {
    const nudge = pickNudge({ lastSearch: { q: 'Chuyên viên phân tích dữ liệu kinh doanh cao cấp' }, isAuthenticated: true })
    expect(nudge.text).toBe('Tìm tiếp “Chuyên viên phân tích dữ…” nhé?')
    expect(nudge.search).toEqual({ q: 'Chuyên viên phân tích dữ liệu kinh doanh cao cấp', by: 'title' })
  })
})
