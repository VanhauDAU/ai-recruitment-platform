// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { formatDate, formatMoney, formatNumber, initials } from './format'

describe('format', () => {
  it('formats dates with a four-digit year and a fallback', () => {
    expect(formatDate('2026-12-05')).toBe('05/12/2026')
    expect(formatDate(null)).toBe('—')
    expect(formatDate('not a date', { fallback: '' })).toBe('')
  })

  it('formats numbers and VND without decimals', () => {
    expect(formatNumber(1250)).toBe('1.250')
    expect(formatNumber('')).toBe('—')
    expect(formatMoney(1500000)).toMatch(/1\.500\.000\s?₫/)
  })

  it('takes the Vietnamese given name for avatar initials', () => {
    expect(initials('Nguyễn Văn an')).toBe('A')
    expect(initials('Nguyễn Văn An', { count: 2 })).toBe('NA')
    expect(initials('  ')).toBe('?')
  })
})
