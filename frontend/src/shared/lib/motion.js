/** Người dùng bật "giảm chuyển động" trong hệ điều hành: tắt hiệu ứng trang trí, giữ nội dung. */
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** Đọc một lần (trong effect, handler, khởi tạo state); trong render dùng `useReducedMotion`. */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.(REDUCED_MOTION_QUERY).matches)
}
