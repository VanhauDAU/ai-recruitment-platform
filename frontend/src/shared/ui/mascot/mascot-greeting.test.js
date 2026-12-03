import { afterEach, describe, expect, it } from 'vitest'
import {
  callName,
  greetingFor,
  hasGreetedThisSession,
  markGreetedThisSession,
} from './mascot-greeting'

const at = (month, day, hour) => new Date(2026, month - 1, day, hour)

describe('mascot-greeting', () => {
  afterEach(() => window.sessionStorage.clear())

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

  it('đêm Giáng sinh và ngày 25/12 chào riêng', () => {
    expect(greetingFor(at(12, 24, 21), 'Hậu')).toBe('Giáng sinh an lành, Hậu!')
    expect(greetingFor(at(12, 26, 9), 'Hậu')).toBe('Chào buổi sáng, Hậu!')
  })

  it('đánh dấu đã chào cho cả phiên', () => {
    expect(hasGreetedThisSession()).toBe(false)
    markGreetedThisSession()
    expect(hasGreetedThisSession()).toBe(true)
  })
})
