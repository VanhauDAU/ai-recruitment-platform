import { describe, expect, it } from 'vitest'
import { cvTitleSuggestions, isUntitledCv, untitledCvTitle } from './cv-title'

describe('cv title', () => {
  it('treats blank and the placeholder title (any UI language) as untitled', () => {
    expect(isUntitledCv('')).toBe(true)
    expect(isUntitledCv(null)).toBe(true)
    expect(isUntitledCv(` ${untitledCvTitle().toUpperCase()} `)).toBe(true)
    expect(isUntitledCv('Untitled CV')).toBe(true)
    expect(isUntitledCv('CV Marketing')).toBe(false)
  })

  it('suggests titles from the name and position, name first', () => {
    expect(cvTitleSuggestions({ fullName: ' Lê Văn Hậu ', headline: 'Kỹ sư AI' })).toEqual(['CV của Lê Văn Hậu', 'CV Kỹ sư AI', 'CV Kỹ sư AI - Lê Văn Hậu'])
    expect(cvTitleSuggestions({ fullName: 'An' })).toEqual(['CV của An'])
    expect(cvTitleSuggestions({ fullName: '', headline: '' })).toEqual([])
  })
})
