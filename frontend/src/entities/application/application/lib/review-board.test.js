import { describe, expect, it } from 'vitest'
import { reviewLinkExpiry } from './review-board'

const NOW = Date.parse('2026-12-04T12:00:00Z')

describe('reviewLinkExpiry', () => {
  it('says how long an active link has left and flags the last day', () => {
    expect(reviewLinkExpiry('2026-12-10T12:00:00Z', NOW)).toEqual({ text: 'Còn 6 ngày', soon: false })
    expect(reviewLinkExpiry('2026-12-04T17:00:00Z', NOW)).toEqual({ text: 'Còn 5 giờ', soon: true })
  })

  it('has nothing to say once the link has expired', () => {
    expect(reviewLinkExpiry('2026-12-04T11:00:00Z', NOW)).toBeNull()
    expect(reviewLinkExpiry(null, NOW)).toBeNull()
  })
})
