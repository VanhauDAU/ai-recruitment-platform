const SMALL_ENOUGH_BYTES = 300 * 1024

function encode(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality))
}

export async function shrinkImage(file, { maxWidth, maxHeight, quality = 0.85, force = false }) {
  if (typeof createImageBitmap !== 'function' || !file?.type?.startsWith('image/')) return file
  let bitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    return file
  }
  try {
    const scale = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height)
    if (!force && scale === 1 && file.size <= SMALL_ENOUGH_BYTES) return file
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    let blob = await encode(canvas, 'image/webp', quality)
    if (blob?.type !== 'image/webp') {
      blob = file.type === 'image/png' && !force ? null : await encode(canvas, 'image/jpeg', quality)
    }
    if (!blob || (!force && blob.size >= file.size)) return file
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
    const name = `${file.name.replace(/\.[^.]+$/, '') || 'image'}.${extension}`
    return new File([blob], name, { type: blob.type, lastModified: file.lastModified })
  } finally {
    bitmap.close?.()
  }
}
