import { describe, expect, it } from 'vitest'
import {
  activeVerificationQuickChip,
  activeVerificationTile,
  buildVerificationApiParams,
  hasCustomVerificationFilters,
  verificationFiltersFromQuery,
} from './verification-query'

describe('verification queue query helpers', () => {
  it('parses default filters cleanly', () => {
    const filters = verificationFiltersFromQuery(new URLSearchParams())
    expect(filters).toEqual({
      q: '',
      status: 'actionable',
      document_type: '',
      phone_verified: '',
      age: '',
      ordering: '-submitted_at',
      company: '',
      page: 1,
      submitted_from: '',
      submitted_to: '',
    })
    expect(activeVerificationTile(filters)).toBe('actionable')
    expect(activeVerificationQuickChip(filters)).toBe('')
    expect(hasCustomVerificationFilters(filters)).toBe(false)
    expect(buildVerificationApiParams(filters, '')).toEqual({
      page: 1,
      status: 'actionable',
      ordering: '-submitted_at',
    })
  })

  it('maps overdue tile, quick chip, and company filter', () => {
    const params = new URLSearchParams(
      'verify_status=actionable&verify_age=over_72h&verify_ordering=submitted_at&company=cmp_1&verify_q=Tech',
    )
    const filters = verificationFiltersFromQuery(params)
    expect(activeVerificationTile(filters)).toBe('overdue')
    expect(activeVerificationQuickChip(filters)).toBe('over_72h')
    expect(hasCustomVerificationFilters(filters)).toBe(true)
    expect(buildVerificationApiParams(filters, 'Tech')).toEqual({
      page: 1,
      q: 'Tech',
      status: 'actionable',
      age: 'over_72h',
      ordering: 'submitted_at',
      company: 'cmp_1',
    })
  })

  it('maps unverified phone quick chip and clears status when viewing all', () => {
    const filters = verificationFiltersFromQuery(
      new URLSearchParams('verify_status=all&verify_phone=false&verify_page=2'),
    )
    expect(activeVerificationTile(filters)).toBe('')
    expect(activeVerificationQuickChip(filters)).toBe('unverified_phone')
    expect(buildVerificationApiParams(filters, '')).toEqual({
      page: 2,
      phone_verified: 'false',
      ordering: '-submitted_at',
    })
  })
})
