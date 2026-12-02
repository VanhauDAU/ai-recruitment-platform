import { describe, expect, it } from 'vitest'
import { apiOrdering, applicationFilterChips, applicationFilterParams } from './application-filters'

describe('job application filters', () => {
  const summary = { total: 6, unanswered: 3, by_status: { submitted: 2, shortlisted: 4 } }

  it('hides empty status chips unless the filter selects them', () => {
    expect(applicationFilterChips(summary, 'all').map((chip) => chip.value)).toEqual(['all', 'unanswered', 'submitted', 'shortlisted'])
    expect(applicationFilterChips(summary, 'rejected').map((chip) => chip.value)).toContain('rejected')
  })

  it('maps chips and column sorting onto the recruiter applications API', () => {
    expect(applicationFilterParams('all')).toEqual({})
    expect(applicationFilterParams('unanswered')).toEqual({ scope: 'unanswered' })
    expect(applicationFilterParams('interviewed')).toEqual({ status: 'interviewed' })
    expect(applicationFilterParams('unknown')).toEqual({})
    expect(apiOrdering('')).toBe('newest')
    expect(apiOrdering('applied_at')).toBe('oldest')
    expect(apiOrdering('-ai_match')).toBe('ai_match')
  })
})
