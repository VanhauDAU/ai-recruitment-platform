import { describe, expect, it } from 'vitest'
import { reviewerSuggestions } from './reviewer-suggestions'

describe('reviewerSuggestions', () => {
  const contacts = [
    { name: 'Chị Hoa', email: 'Hoa@Partner.vn' },
    { name: 'Hoa (cũ)', email: 'hoa@partner.vn' },
    { name: 'Sếp C', email: 'sep.c@partner.vn' },
  ]

  it('drops duplicate emails', () => {
    expect(reviewerSuggestions({ contacts })).toEqual([
      { name: 'Chị Hoa', email: 'Hoa@Partner.vn' },
      { name: 'Sếp C', email: 'sep.c@partner.vn' },
    ])
  })

  it('filters by name or email and hides the exact address already typed', () => {
    expect(reviewerSuggestions({ contacts, typed: 'sếp' }).map((item) => item.name)).toEqual(['Sếp C'])
    expect(reviewerSuggestions({ contacts, typed: 'sep.c@partner.vn' })).toEqual([])
  })
})
