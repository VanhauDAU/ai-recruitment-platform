// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { foldText, matchesQuery } from './text'

describe('text', () => {
  it('folds Vietnamese diacritics and đ', () => {
    expect(foldText('  Đà Nẵng ')).toBe('da nang')
  })

  it('matches every word regardless of accents and order', () => {
    expect(matchesQuery('TP. Hồ Chí Minh', 'ho minh')).toBe(true)
    expect(matchesQuery('Hà Nội', 'ha noi')).toBe(true)
    expect(matchesQuery('Hà Nội', 'hai phong')).toBe(false)
  })
})
