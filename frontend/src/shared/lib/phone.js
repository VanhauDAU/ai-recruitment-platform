const MOBILE = /^(0|\+84)[35789]\d{8}$/

export function compactPhone(value) {
  return String(value || '').replace(/[\s.()-]/g, '')
}

export function isVietnameseMobile(value) {
  return MOBILE.test(compactPhone(value))
}
