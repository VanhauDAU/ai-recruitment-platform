import { EMPLOYER_DASHBOARD_PLACEMENT, HOME_HERO_PLACEMENT } from '@/entities/content/banner'

// Khung cắt ảnh theo vị trí + loại slide: carousel trang chủ (ảnh 8:3, minh họa slide chữ 4:3)
// và dải banner Bảng tin NTD (7:3). Vị trí khác giữ nguyên ảnh gốc.
const CROP_FRAMES = {
  [HOME_HERO_PLACEMENT]: { image: { aspect: 8 / 3, width: 1600 }, promo: { aspect: 4 / 3, width: 960 } },
  [EMPLOYER_DASHBOARD_PLACEMENT]: { image: { aspect: 7 / 3, width: 1400 } },
}

/** `{ aspect, width }` của khung cắt, `null` khi vị trí/loại này không cắt ảnh. */
export function cropFrame(placement, kind) {
  return CROP_FRAMES[placement]?.[kind] || null
}

const OUTPUT_TYPE = 'image/webp'
const OUTPUT_QUALITY = 0.9

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

/**
 * Vẽ vùng đã chọn (pixel của ảnh gốc) ra canvas đúng khung `width` × `width / aspect`.
 * Vùng chọn nhỏ hơn (ảnh gốc nhỏ hoặc phóng to nhiều) được phóng lên cho đủ khung thay vì
 * gửi ảnh nhỏ để server từ chối; hộp cắt đã cảnh báo khi ảnh có thể kém nét.
 */
export async function cropToFile(src, area, { width, aspect, name = 'banner.webp' }) {
  const image = await loadImage(src)
  const height = Math.round(width / aspect)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height)
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, OUTPUT_TYPE, OUTPUT_QUALITY))
  return new File([blob], name.replace(/\.[^.]+$/, '') + '.webp', { type: OUTPUT_TYPE })
}
