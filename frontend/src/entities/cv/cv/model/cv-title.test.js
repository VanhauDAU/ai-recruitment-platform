import { describe, expect, it } from 'vitest'
import { isUntitledCv, suggestedCvTitle, untitledCvTitle } from './cv-title'

describe('cv title', () => {
  it('treats blank and the placeholder title (any UI language) as untitled', () => {
    expect(isUntitledCv('')).toBe(true)
    expect(isUntitledCv(null)).toBe(true)
    expect(isUntitledCv(` ${untitledCvTitle().toUpperCase()} `)).toBe(true)
    expect(isUntitledCv('Untitled CV')).toBe(true)
    expect(isUntitledCv('CV Marketing')).toBe(false)
  })

  it('suggests "CV của {họ tên}" and nothing without a name', () => {
    expect(suggestedCvTitle(' Lê Văn Hậu ')).toBe('CV của Lê Văn Hậu')
    expect(suggestedCvTitle('')).toBe('')
  })
})
