export function buildShareLinks({ url, title = '' }) {
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(title)
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    twitter: `https://twitter.com/intent/tweet?url=${u}${title ? `&text=${t}` : ''}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    telegram: `https://t.me/share/url?url=${u}${title ? `&text=${t}` : ''}`,
    email: `mailto:?subject=${t}&body=${u}`,
  }
}

export function openShareWindow(href) {
  window.open(href, '_blank', 'noopener,noreferrer,width=640,height=560')
}

export function canUseWebShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function'
}

export async function shareViaWebApi(data) {
  if (!canUseWebShare()) return false
  try {
    await navigator.share(data)
    return true
  } catch (error) {
    return error?.name === 'AbortError'
  }
}
