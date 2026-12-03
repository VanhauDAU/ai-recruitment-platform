const collator = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' })

function compare(left, right) {
  if (typeof left === 'number' || typeof left === 'boolean') return Number(left) - Number(right ?? 0)
  return collator.compare(String(left ?? ''), String(right ?? ''))
}

/**
 * Sắp xếp danh sách đã tải trọn ở client (danh mục quản trị server không phân trang), cùng quy
 * ước `ordering` của DataTable: 'field' tăng, '-field' giảm, '' giữ thứ tự server. `accessors`
 * đổi giá trị so sánh của một field (vd. `{ coverage: (row) => row.coverage.own }`).
 */
export function sortRows(rows, ordering, accessors = {}) {
  if (!ordering) return rows
  const descending = ordering.startsWith('-')
  const field = descending ? ordering.slice(1) : ordering
  const valueOf = accessors[field] ?? ((row) => row[field])
  return [...rows].sort((left, right) => compare(valueOf(left), valueOf(right)) * (descending ? -1 : 1))
}
