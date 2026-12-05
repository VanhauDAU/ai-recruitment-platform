import { matchesQuery } from '@/shared/lib/text'

export function filterTags(tags, { query, visibility }) {
  return tags.filter((tag) => (
    matchesQuery(`${tag.name} ${tag.slug}`, query)
    && (!visibility || (visibility === 'active') === Boolean(tag.is_active))
  ))
}
