import { describe, expect, it } from 'vitest'
import { sortRows } from './sort-rows'

const rows = [
  { name: 'Đỏ', count: 2, active: false },
  { name: 'An', count: 10, active: true },
  { name: 'Bạc', count: 1, active: true },
]

describe('sortRows', () => {
  it('keeps the server order without ordering and never mutates the input', () => {
    expect(sortRows(rows, '')).toBe(rows)
    sortRows(rows, '-count')
    expect(rows[0].name).toBe('Đỏ')
  })

  it('sorts Vietnamese text, numbers and flags in both directions', () => {
    expect(sortRows(rows, 'name').map((row) => row.name)).toEqual(['An', 'Bạc', 'Đỏ'])
    expect(sortRows(rows, '-count').map((row) => row.count)).toEqual([10, 2, 1])
    expect(sortRows(rows, 'active').map((row) => row.name)).toEqual(['Đỏ', 'An', 'Bạc'])
  })

  it('uses an accessor for derived values', () => {
    expect(sortRows(rows, 'rank', { rank: (row) => -row.count }).map((row) => row.name)).toEqual(['An', 'Đỏ', 'Bạc'])
  })
})
