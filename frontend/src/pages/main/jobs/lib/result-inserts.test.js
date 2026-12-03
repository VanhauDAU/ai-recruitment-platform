import { describe, expect, it } from 'vitest'
import { resultInsertPositions } from './result-inserts'

describe('resultInsertPositions', () => {
  it('skips inline blocks for very short lists', () => {
    expect(resultInsertPositions({ resultCount: 2, locationKey: '', hasRelatedTerms: true }))
      .toEqual({ wardIndex: 1, bannerIndex: null, termsIndex: null })
  })

  it('puts the banner after the fifth job and related searches after the tenth', () => {
    const positions = resultInsertPositions({ resultCount: 20, locationKey: '1', hasRelatedTerms: true })
    expect(positions.bannerIndex).toBe(5)
    expect(positions.termsIndex).toBe(positions.wardIndex === 10 ? 9 : 10)
    expect(positions.wardIndex).toBeGreaterThanOrEqual(7)
    expect(positions.wardIndex).toBeLessThanOrEqual(14)
  })

  it('moves related searches off the banner slot on short pages', () => {
    expect(resultInsertPositions({ resultCount: 5, locationKey: '', hasRelatedTerms: true }).termsIndex).toBe(4)
    expect(resultInsertPositions({ resultCount: 5, locationKey: '', hasRelatedTerms: false }).termsIndex).toBeNull()
  })

  it('keeps the ward suggestion position stable for the same locations', () => {
    const first = resultInsertPositions({ resultCount: 20, locationKey: '79,1', hasRelatedTerms: false })
    expect(resultInsertPositions({ resultCount: 20, locationKey: '79,1', hasRelatedTerms: false })).toEqual(first)
  })
})
