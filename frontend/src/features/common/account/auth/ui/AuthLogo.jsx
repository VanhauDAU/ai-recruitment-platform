import { BrandLogo } from '@/entities/system/site-settings'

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
