// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { listOrdering } from './list-ordering'

describe('listOrdering', () => {
  it('cycles a column ascending → descending → back to the default order', () => {
    expect(listOrdering('full_name', '-date_joined', '-date_joined')).toBe('full_name')
    expect(listOrdering('-full_name', 'full_name', '-date_joined')).toBe('-full_name')
    expect(listOrdering('', '-full_name', '-date_joined')).toBe('')
  })

  it('flips the default column instead of leaving it stuck on the default', () => {
    expect(listOrdering('', '-date_joined', '-date_joined')).toBe('date_joined')
    expect(listOrdering('-date_joined', 'date_joined', '-date_joined')).toBe('')
  })
})
