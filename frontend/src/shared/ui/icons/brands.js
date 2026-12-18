import { siAndroid, siApple, siFacebook, siGithub, siGoogle, siGooglemeet, siInstagram, siThreads, siTiktok, siX, siYoutube, siZalo } from 'simple-icons'

export const BRANDS = {
  android: siAndroid,
  apple: siApple,
  facebook: siFacebook,
  github: siGithub,
  google: siGoogle,
  googlemeet: siGooglemeet,
  instagram: siInstagram,
  threads: siThreads,
  tiktok: siTiktok,
  x: siX,
  youtube: siYoutube,
  zalo: siZalo,
}

/** Màu thương hiệu (#hex) cho logo có màu; null với thương hiệu đen để icon theo màu chữ, hợp cả nền tối. */
export function brandColor(brand) {
  if (brand === 'linkedin') return '#0A66C2'
  const hex = BRANDS[brand]?.hex
  return hex && hex !== '000000' ? `#${hex}` : null
}
