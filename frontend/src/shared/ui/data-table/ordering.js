// Thứ tự server: 'field' tăng, '-field' giảm, '' mặc định. Bấm lần lượt tăng → giảm → bỏ.
export function nextOrdering(ordering, field) {
  if (ordering === field) return `-${field}`
  if (ordering === `-${field}`) return ''
  return field
}

export function sortState(ordering, field) {
  if (ordering === field) return 'ascending'
  if (ordering === `-${field}`) return 'descending'
  return 'none'
}
