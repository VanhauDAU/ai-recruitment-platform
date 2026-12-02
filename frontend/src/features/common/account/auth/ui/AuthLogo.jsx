import { BrandLogo } from '@/entities/system/site-settings'

/** Logo thu nhỏ trên đầu form xác thực; `align="start"` khi tiêu đề canh trái. */
export default function AuthLogo({ align = 'center', className = '' }) {
  return (
    <BrandLogo
      variant="mark"
      showText={false}
      className={`flex h-12 w-12 items-center justify-center rounded-xl ${align === 'center' ? 'mx-auto' : ''} ${className}`}
      imageClassName="h-full w-full object-contain"
      markClassName="h-12 w-12 rounded-xl text-base"
    />
  )
}
