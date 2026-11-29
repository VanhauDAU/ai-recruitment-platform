// Nguồn sự thật duy nhất cho base URL của asset tĩnh công khai (Cloudflare R2).
// Trước đây base URL bị hardcode lặp lại ở từng trang; gom về đây để đổi bucket
// theo môi trường chỉ bằng biến VITE_PUBLIC_ASSET_BASE_URL mà không sửa code.
//
// `publicAsset(path)` trỏ tới bucket media công khai chính (`media.procv.site`).
// `legacyAsset(path)` giữ fallback bucket legacy cho bộ ảnh `frontend/legacy/`
// cũ trong môi trường dev chưa đặt VITE_PUBLIC_ASSET_BASE_URL.
const PUBLIC_ASSET_BASE_URL = (
  import.meta.env.VITE_PUBLIC_ASSET_BASE_URL || 'https://media.procv.site'
).replace(/\/+$/, '')

const LEGACY_ASSET_BASE_URL = (
  import.meta.env.VITE_PUBLIC_ASSET_BASE_URL || 'https://pub-8375cfb0dcca48ed8459003b91080f08.r2.dev'
).replace(/\/+$/, '')

export function publicAsset(pathname) {
  return `${PUBLIC_ASSET_BASE_URL}/${String(pathname).replace(/^\/+/, '')}`
}

export function legacyAsset(pathname) {
  return `${LEGACY_ASSET_BASE_URL}/frontend/legacy/${String(pathname).replace(/^\/+/, '')}`
}
