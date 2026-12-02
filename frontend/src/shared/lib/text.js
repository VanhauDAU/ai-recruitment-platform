/** Chữ thường, bỏ dấu tiếng Việt (đ → d) để so khớp tìm kiếm không phân biệt dấu. */
export function foldText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u0111/gi, 'd') // đ/Đ không tách dấu khi NFD
    .toLowerCase()
    .trim()
}

/** `true` khi mọi từ trong `query` xuất hiện trong `text` (không dấu, không phân biệt hoa thường). */
export function matchesQuery(text, query) {
  const haystack = foldText(text)
  return foldText(query).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word))
}
