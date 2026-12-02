// Trang hiển thị: đầu, cuối, hai trang quanh trang hiện tại; khoảng trống thành "…".
export function pageWindow(page, pageCount) {
  const pages = new Set([1, pageCount, page - 1, page, page + 1])
  const sorted = [...pages].filter((item) => item >= 1 && item <= pageCount).sort((a, b) => a - b)
  return sorted.flatMap((item, index) => (index > 0 && item - sorted[index - 1] > 1 ? ['gap', item] : [item]))
}
