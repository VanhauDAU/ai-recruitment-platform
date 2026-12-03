import { describe, expect, it } from 'vitest'
import { callName, greetingFor, isChristmasSeason, LOGIN_PATH, pickNudge } from './mascot-messages'

const at = (month, day, hour) => new Date(2026, month - 1, day, hour)

describe('mascot-messages', () => {
  it('gọi bằng chữ cuối của họ tên', () => {
    expect(callName('  Lê Văn   Hậu ')).toBe('Hậu')
    expect(callName('')).toBe('')
    expect(callName(undefined)).toBe('')
  })

  it('chào theo giờ, khách được gọi là "bạn"', () => {
    expect(greetingFor(at(11, 4, 8), 'Lê Văn Hậu')).toBe('Chào buổi sáng, Hậu!')
    expect(greetingFor(at(11, 4, 12), 'Lê Văn Hậu')).toBe('Trưa vui vẻ nhé, Hậu!')
    expect(greetingFor(at(11, 4, 15), null)).toBe('Chào buổi chiều, bạn!')
    expect(greetingFor(at(11, 4, 20), 'An')).toBe('Chào buổi tối, An!')
    expect(greetingFor(at(11, 4, 23), 'An')).toBe('Khuya rồi An ơi, xem nhanh rồi nghỉ nhé!')
    expect(greetingFor(at(11, 4, 2), 'An')).toBe('Khuya rồi An ơi, xem nhanh rồi nghỉ nhé!')
  })

  it('mùa Giáng sinh là tháng 12, ngày 24–25 chào riêng', () => {
    expect(isChristmasSeason(at(12, 1, 9))).toBe(true)
    expect(isChristmasSeason(at(1, 1, 9))).toBe(false)
    expect(greetingFor(at(12, 24, 21), 'Hậu')).toBe('Giáng sinh an lành, Hậu!')
    expect(greetingFor(at(12, 26, 9), 'Hậu')).toBe('Chào buổi sáng, Hậu!')
  })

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
