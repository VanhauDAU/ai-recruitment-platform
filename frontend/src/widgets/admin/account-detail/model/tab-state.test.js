// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { resolveActiveAdminAccountTab } from './tab-state'

const employerTabs = [
  { value: 'overview' },
  { value: 'verification' },
  { value: 'activity' },
]

describe('resolveActiveAdminAccountTab', () => {
  it('keeps a shareable verification deep-link active', () => {
    expect(resolveActiveAdminAccountTab(employerTabs, 'verification')).toBe('verification')
  })

  it('sends the old employer profile link to the merged overview', () => {
    expect(resolveActiveAdminAccountTab(employerTabs, 'profile')).toBe('overview')
    expect(resolveActiveAdminAccountTab([{ value: 'overview' }, { value: 'profile' }], 'profile')).toBe('profile')
  })

  it('falls back safely when the requested tab does not belong to the role', () => {
    expect(resolveActiveAdminAccountTab(employerTabs, 'consents')).toBe('overview')
  })
})
