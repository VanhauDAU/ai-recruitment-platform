// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { isVietnameseMobile } from './phone'

describe('phone', () => {
  it('accepts Vietnamese mobile numbers written with separators', () => {
    expect(isVietnameseMobile('0912 345 678')).toBe(true)
    expect(isVietnameseMobile('+84 (91) 234-5678')).toBe(true)
    expect(isVietnameseMobile('0212345678')).toBe(false)
    expect(isVietnameseMobile('091234567')).toBe(false)
  })
})
