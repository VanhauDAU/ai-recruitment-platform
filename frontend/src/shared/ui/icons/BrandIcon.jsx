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

// Glyph của bộ icon antd cũ (@ant-design/icons-svg, MIT) mà cổng ứng viên đang dùng: ô vuông
// Facebook/LinkedIn/X, YouTube đặc, TikTok nét, chim Twitter — giữ đúng dáng sau khi bỏ antd.
const LEGACY_GLYPHS = {
  'facebook-square': 'M880 112H144c-17.7 0-32 14.3-32 32v736c0 17.7 14.3 32 32 32h736c17.7 0 32-14.3 32-32V144c0-17.7-14.3-32-32-32zm-92.4 233.5h-63.9c-50.1 0-59.8 23.8-59.8 58.8v77.1h119.6l-15.6 120.7h-104V912H539.2V602.2H434.9V481.4h104.3v-89c0-103.3 63.1-159.6 155.3-159.6 44.2 0 82.1 3.3 93.2 4.8v107.9z',
  'linkedin-square': 'M880 112H144c-17.7 0-32 14.3-32 32v736c0 17.7 14.3 32 32 32h736c17.7 0 32-14.3 32-32V144c0-17.7-14.3-32-32-32zM349.3 793.7H230.6V411.9h118.7v381.8zm-59.3-434a68.8 68.8 0 1168.8-68.8c-.1 38-30.9 68.8-68.8 68.8zm503.7 434H675.1V608c0-44.3-.8-101.2-61.7-101.2-61.7 0-71.2 48.2-71.2 98v188.9H423.7V411.9h113.8v52.2h1.6c15.8-30 54.5-61.7 112.3-61.7 120.2 0 142.3 79.1 142.3 181.9v209.4z',
  'youtube-filled': 'M941.3 296.1a112.3 112.3 0 00-79.2-79.3C792.2 198 512 198 512 198s-280.2 0-350.1 18.7A112.12 112.12 0 0082.7 296C64 366 64 512 64 512s0 146 18.7 215.9c10.3 38.6 40.7 69 79.2 79.3C231.8 826 512 826 512 826s280.2 0 350.1-18.8c38.6-10.3 68.9-40.7 79.2-79.3C960 658 960 512 960 512s0-146-18.7-215.9zM423 646V378l232 133-232 135z',
  'tiktok-outline': 'M530.01 112.67c43.67-.67 87-.34 130.33-.67 2.67 51 21 103 58.33 139 37.33 37 90 54 141.33 59.66V445c-48-1.67-96.33-11.67-140-32.34-19-8.66-36.66-19.66-54-31-.33 97.33.34 194.67-.66 291.67-2.67 46.66-18 93-45 131.33-43.66 64-119.32 105.66-196.99 107-47.66 2.66-95.33-10.34-136-34.34C220.04 837.66 172.7 765 165.7 687c-.67-16.66-1-33.33-.34-49.66 6-63.34 37.33-124 86-165.34 55.33-48 132.66-71 204.99-57.33.67 49.34-1.33 98.67-1.33 148-33-10.67-71.67-7.67-100.67 12.33-21 13.67-37 34.67-45.33 58.34-7 17-5 35.66-4.66 53.66 8 54.67 60.66 100.67 116.66 95.67 37.33-.34 73-22 92.33-53.67 6.33-11 13.33-22.33 13.66-35.33 3.34-59.67 2-119 2.34-178.66.33-134.34-.34-268.33.66-402.33',
  'twitter': 'M928 254.3c-30.6 13.2-63.9 22.7-98.2 26.4a170.1 170.1 0 0075-94 336.64 336.64 0 01-108.2 41.2A170.1 170.1 0 00672 174c-94.5 0-170.5 76.6-170.5 170.6 0 13.2 1.6 26.4 4.2 39.1-141.5-7.4-267.7-75-351.6-178.5a169.32 169.32 0 00-23.2 86.1c0 59.2 30.1 111.4 76 142.1a172 172 0 01-77.1-21.7v2.1c0 82.9 58.6 151.6 136.7 167.4a180.6 180.6 0 01-44.9 5.8c-11.1 0-21.6-1.1-32.2-2.6C211 652 273.9 701.1 348.8 702.7c-58.6 45.9-132 72.9-211.7 72.9-14.3 0-27.5-.5-41.2-2.1C171.5 822 261.2 850 357.8 850 671.4 850 843 590.2 843 364.7c0-7.4 0-14.8-.5-22.2 33.2-24.3 62.3-54.4 85.5-88.2z',
  'x-square': 'M823.11 912H200.9A88.9 88.9 0 01112 823.11V200.9A88.9 88.9 0 01200.89 112H823.1A88.9 88.9 0 01912 200.89V823.1A88.9 88.9 0 01823.11 912M286 291l171.77 245.28L286 735h45.3l146.57-170.03L596.94 735H740L555.9 472.1 715 289h-44.67L535.79 443.4 429.06 291zm69.05 37.65L614 697.35h56.96L412 328.65h-56.96z',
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
  if (LEGACY_GLYPHS[brand]) {
    return (
      <svg {...common} viewBox="64 64 896 896" fill="currentColor">
        <path d={LEGACY_GLYPHS[brand]} />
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

