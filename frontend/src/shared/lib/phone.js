// Số di động Việt Nam: 0 hoặc +84 rồi đầu số 3/5/7/8/9 và 8 chữ số, khớp kiểm tra backend.
const MOBILE = /^(0|\+84)[35789]\d{8}$/

/** Bỏ khoảng trắng, dấu chấm, gạch, ngoặc mà người dùng hay gõ. */
export function compactPhone(value) {
  return String(value || '').replace(/[\s.()-]/g, '')
}

export function isVietnameseMobile(value) {
  return MOBILE.test(compactPhone(value))
}
