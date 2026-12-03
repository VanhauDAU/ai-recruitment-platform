// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { filterTags } from './tag-list'

const tags = [
  { name: 'Sales', slug: 'sales', is_active: true, post_count: 12 },
  { name: 'Kỹ năng mềm', slug: 'ky-nang-mem', is_active: false, post_count: 3 },
  { name: 'Phỏng vấn', slug: 'phong-van', is_active: true, post_count: 20 },
]

describe('blog tag list', () => {
  it('filters by unaccented keyword and visibility', () => {
    expect(filterTags(tags, { query: 'ky nang', visibility: '' }).map((tag) => tag.slug)).toEqual(['ky-nang-mem'])
    expect(filterTags(tags, { query: '', visibility: 'hidden' }).map((tag) => tag.slug)).toEqual(['ky-nang-mem'])
    expect(filterTags(tags, { query: '', visibility: 'active' })).toHaveLength(2)
  })
})
