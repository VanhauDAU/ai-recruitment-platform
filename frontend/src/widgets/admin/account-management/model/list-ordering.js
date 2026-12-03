/**
 * Thứ tự ghi lên URL sau một cú bấm tiêu đề cột của DataTable (tăng → giảm → bỏ). Bỏ sắp xếp
 * thì về thứ tự mặc định của backend; riêng cột đang là mặc định thì đảo chiều để cột luôn bấm
 * được. Thứ tự mặc định không ghi lên URL ('').
 */
export function listOrdering(next, current, fallback) {
  const value = next || (current === fallback ? fallback.replace(/^-/, '') : fallback)
  return value === fallback ? '' : value
}
