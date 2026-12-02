import { GlobeIcon, MailIcon, QrCodeIcon, Share2Icon, UsersIcon } from 'lucide-react'
import BrandIcon from '@/shared/ui/icons/BrandIcon'

const brand = (name) => function Brand() {
  return <BrandIcon brand={name} />
}

// Biểu tượng và màu nhận diện của từng nền tảng (màu chỉ dùng cho ô biểu tượng).
const KINDS = {
  facebook_page: { icon: brand('facebook'), color: '#1877f2' },
  facebook_group: { icon: UsersIcon, color: '#1877f2' },
  instagram: { icon: brand('instagram'), color: '#d62976' },
  threads: { icon: brand('threads'), color: '#111827' },
  linkedin: { icon: brand('linkedin'), color: '#0a66c2' },
  zalo: { icon: brand('zalo'), color: '#0068ff' },
  tiktok: { icon: brand('tiktok'), color: '#111827' },
  email: { icon: MailIcon, color: '#b45309' },
  website: { icon: GlobeIcon, color: '#047857' },
  qr_offline: { icon: QrCodeIcon, color: '#334155' },
  other: { icon: Share2Icon, color: '#64748b' },
}

const SIZES = {
  sm: { width: 24, height: 24, borderRadius: 7, fontSize: 13 },
  md: { width: 36, height: 36, borderRadius: 10, fontSize: 18 },
  lg: { width: 44, height: 44, borderRadius: 12, fontSize: 22 },
}

// Style nội tuyến: entity có thể nằm trong chunk khởi tạo, không thêm CSS toàn cục.
export default function ChannelIcon({ kind, size = 'md' }) {
  const meta = KINDS[kind] || KINDS.other
  const Icon = meta.icon
  return (
    <span
      style={{
        display: 'inline-flex',
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        background: `color-mix(in srgb, ${meta.color} 12%, #fff)`,
        color: meta.color,
        ...SIZES[size],
      }}
      aria-hidden
    >
      <Icon />
    </span>
  )
}
