import { describe, expect, it } from 'vitest'
import { legacyAsset, publicAsset } from './assets'

describe('shared asset URL helpers', () => {
  it('resolves publicAsset against the primary media R2 host by default', () => {
    expect(publicAsset('/site/illustrations/employer-verification.webp')).toBe(
      'https://media.procv.site/site/illustrations/employer-verification.webp',
    )
  })

  it('keeps legacyAsset pointing under frontend/legacy/', () => {
    expect(legacyAsset('blog/search-tool-v2.png')).toMatch(
      /\/frontend\/legacy\/blog\/search-tool-v2\.png$/,
    )
  })
})
