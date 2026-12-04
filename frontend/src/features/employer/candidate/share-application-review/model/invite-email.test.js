import { describe, expect, it } from 'vitest'
import { parseNamedEmail, suggestEmailDomain } from './invite-email'

describe('parseNamedEmail', () => {
  it('splits a name and an address copied from a mail client', () => {
    expect(parseNamedEmail('"Lê Ngọc Anh" <lengocanh@gmail.com>')).toEqual({ name: 'Lê Ngọc Anh', email: 'lengocanh@gmail.com' })
    expect(parseNamedEmail(' Minh <minh@acme.vn> ')).toEqual({ name: 'Minh', email: 'minh@acme.vn' })
    expect(parseNamedEmail('minh@acme.vn')).toEqual({ name: '', email: 'minh@acme.vn' })
  })

  it('ignores text that is not an address', () => {
    expect(parseNamedEmail('Anh Minh')).toBeNull()
    expect(parseNamedEmail('Minh <không phải email>')).toBeNull()
  })
})

describe('suggestEmailDomain', () => {
  it('fixes typos of common and company domains', () => {
    expect(suggestEmailDomain('lan@gmial.com')).toBe('lan@gmail.com')
    expect(suggestEmailDomain('lan@gmail.con')).toBe('lan@gmail.com')
    expect(suggestEmailDomain('lan@hotmal.com')).toBe('lan@hotmail.com')
    expect(suggestEmailDomain('lan@acme-copr.vn', ['acme-corp.vn'])).toBe('lan@acme-corp.vn')
  })

  it('leaves real domains alone', () => {
    expect(suggestEmailDomain('lan@gmail.com')).toBe('')
    expect(suggestEmailDomain('lan@ymail.com')).toBe('')
    expect(suggestEmailDomain('lan@ftu.edu.vn')).toBe('')
    expect(suggestEmailDomain('lan@dau.edu.vn')).toBe('')
    expect(suggestEmailDomain('lan@')).toBe('')
  })
})
