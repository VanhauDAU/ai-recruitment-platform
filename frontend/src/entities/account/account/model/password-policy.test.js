// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { passwordChecks, passwordError } from './password-policy'

describe('password policy', () => {
  it('checks length, letter case and digits for regular accounts', () => {
    expect(passwordChecks('abc', 'default').map((check) => check.passed)).toEqual([false, false, false])
    expect(passwordError('abcdefgh')).toBe('Mật khẩu phải có chữ in hoa và chữ thường')
    expect(passwordError('Abcdefgh')).toBe('Mật khẩu phải có ít nhất 1 chữ số')
    expect(passwordError('Abcdefg1')).toBeUndefined()
  })

  it('also requires a special character for employer accounts', () => {
    expect(passwordChecks('Password1', 'employer')).toHaveLength(4)
    expect(passwordError('Password1', 'employer')).toBe('Mật khẩu phải có ít nhất 1 ký tự đặc biệt')
    expect(passwordError('Password@1', 'employer')).toBeUndefined()
    expect(passwordError('', 'employer')).toBeUndefined()
  })
})
