/** Nối class, bỏ giá trị rỗng/false: `cx('a', on && 'b', className)`. */
export function cx(...parts) {
  return parts.filter(Boolean).join(' ')
}
