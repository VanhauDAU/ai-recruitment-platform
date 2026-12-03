import { describe, expect, it } from 'vitest'
import { highlightParts } from './highlight'

describe('highlightParts', () => {
  it('matches every token regardless of Vietnamese accents', () => {
    expect(highlightParts('Kế Toán Đào tạo', 'ke dao')).toEqual([
      { text: 'Kế', match: true },
      { text: ' Toán ', match: false },
      { text: 'Đào', match: true },
      { text: ' tạo', match: false },
    ])
  })

  it('returns the whole text unmarked when nothing matches', () => {
    expect(highlightParts('Marketing', 'xyz')).toEqual([{ text: 'Marketing', match: false }])
  })
})
