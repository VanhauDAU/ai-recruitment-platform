// Bộ avatar mascot 3D mặc định (scripts/build-mascot-avatars.mjs): 8 chuyển động × 2 nền màu.
// Thứ tự phải khớp danh sách MOTIONS trong script dựng.
const MOTIONS = ['hello', 'thumbs-up', 'think', 'celebrate', 'peek', 'hold-cv', 'search', 'talk']
const ROOT = '/images/mascot/avatars'
const VERSION = 1

// FNV-1a: cùng một người luôn ra cùng một biến thể ở mọi màn hình.
function hash(text) {
  let value = 2166136261
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0), 16777619)
  return value >>> 0
}

export function mascotAvatar(seed) {
  const key = String(seed ?? '').trim().toLowerCase()
  if (!key) return null
  const index = hash(key) % (MOTIONS.length * 2)
  const base = `${ROOT}/${MOTIONS[index % MOTIONS.length]}-${index < MOTIONS.length ? 1 : 2}`
  return { poster: `${base}.webp?v=${VERSION}`, video: `${base}.mp4?v=${VERSION}` }
}
