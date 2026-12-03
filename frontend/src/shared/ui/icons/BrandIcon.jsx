import { useId } from 'react'
import { siAndroid, siApple, siFacebook, siGithub, siGoogle, siInstagram, siThreads, siTiktok, siX, siYoutube, siZalo } from 'simple-icons'

// Logo thương hiệu từ Simple Icons (CC0). LinkedIn không có trong bộ này nên vẽ chữ "in".
const BRANDS = {
  android: siAndroid,
  apple: siApple,
  facebook: siFacebook,
  github: siGithub,
  google: siGoogle,
  instagram: siInstagram,
  threads: siThreads,
  tiktok: siTiktok,
  x: siX,
  youtube: siYoutube,
  zalo: siZalo,
}

/** Logo mạng xã hội cỡ 1em, màu theo chữ (`color` để dùng màu riêng của thương hiệu). */
export default function BrandIcon({ brand, className, title }) {
  const common = { viewBox: '0 0 24 24', width: '1em', height: '1em', className, role: title ? 'img' : undefined, 'aria-hidden': title ? undefined : true, 'aria-label': title }
  const maskId = useId()
  if (brand === 'linkedin') {
    // Chữ "in" khoét xuyên ô vuông (mask) nên hiện đúng trên cả nền sáng lẫn nền tối.
    return (
      <svg {...common} fill="currentColor">
        <mask id={maskId}>
          <rect width="24" height="24" rx="4" fill="#ffffff" />
          <text x="12" y="17.5" fill="#000000" fontFamily="Arial, sans-serif" fontSize="14" fontWeight="700" textAnchor="middle">in</text>
        </mask>
        <rect width="24" height="24" rx="4" mask={`url(#${maskId})`} />
      </svg>
    )
  }
  const icon = BRANDS[brand]
  if (!icon) return null
  return (
    <svg {...common} fill="currentColor">
      <path d={icon.path} />
    </svg>
  )
}

