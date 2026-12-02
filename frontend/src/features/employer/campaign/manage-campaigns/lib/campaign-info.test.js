// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { campaignInfoPayload, campaignInfoValues, campaignRunDays } from './campaign-info'

describe('campaign info values', () => {
  it('keeps API dates as keys and drops the end date when continuous', () => {
    const values = campaignInfoValues({
      name: 'Tuyển Backend',
      start_date: '2026-12-01',
      target_date: '2026-12-31',
    })

    expect(values.start_date).toBe('2026-12-01')
    expect(values.budget_source).toBe('company')
    expect(campaignInfoPayload({ ...values, name: '  Tuyển Backend ' })).toMatchObject({
      name: 'Tuyển Backend',
      start_date: '2026-12-01',
      target_date: '2026-12-31',
    })
    expect(campaignInfoPayload({ ...values, is_continuous: true }).target_date).toBeNull()
    expect(campaignInfoPayload({ ...values, start_date: '' }).start_date).toBeNull()
  })

  it('counts run days inclusively, from today when the start is empty', () => {
    expect(campaignRunDays({ start_date: '2026-12-01', target_date: '2026-12-31' })).toBe(31)
    expect(campaignRunDays({ start_date: '', target_date: '2026-12-10' }, '2026-12-01')).toBe(10)
    expect(campaignRunDays({ target_date: '2026-12-10', is_continuous: true })).toBeNull()
  })
})
