import { describe, expect, it } from 'vitest'
import { counterpartPresenceText } from './presence-text'

describe('counterpartPresenceText', () => {
  const now = Date.parse('2026-12-06T10:00:00Z')

  it('shows active now when online is true', () => {
    expect(counterpartPresenceText({ online: true }, now)).toMatch(/hoạt động|active now/i)
  })

  it('shows just now within 60 seconds and relative time within 7 days', () => {
    expect(counterpartPresenceText({ online: false, last_active_at: '2026-12-06T09:59:30Z' }, now)).toMatch(/vừa|just now/i)
    expect(counterpartPresenceText({ online: false, last_active_at: '2026-12-06T09:45:00Z' }, now)).toMatch(/15/)
  })

  it('returns empty string when offline for more than 7 days or missing timestamp', () => {
    expect(counterpartPresenceText({ online: false, last_active_at: '2026-11-20T10:00:00Z' }, now)).toBe('')
    expect(counterpartPresenceText({ online: false, last_active_at: null }, now)).toBe('')
  })
})
