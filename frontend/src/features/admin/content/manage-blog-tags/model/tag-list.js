import { matchesQuery } from '@/shared/lib/text'

/** Lọc thẻ theo từ khóa (không dấu, theo tên/slug) và trạng thái hiển thị `active` | `hidden` | ''. */
export function filterTags(tags, { query, visibility }) {
  return tags.filter((tag) => (
    matchesQuery(`${tag.name} ${tag.slug}`, query)
    && (!visibility || (visibility === 'active') === Boolean(tag.is_active))
  ))
}
