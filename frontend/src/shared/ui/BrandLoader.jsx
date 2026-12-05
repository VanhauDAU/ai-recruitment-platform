import { prefersReducedMotion } from '@/shared/lib/motion'

const ANIMATED_SRC = '/images/loading/procv-loader.webp'
const STATIC_SRC = '/images/loading/procv-loader-static.webp'

export default function BrandLoader({ size, className = '', style, percent: _percent, ...rest }) {
  return (
    <img
      {...rest}
      src={prefersReducedMotion() ? STATIC_SRC : ANIMATED_SRC}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      className={`inline-block select-none object-contain ${className}`}
      style={size ? { width: size, height: size, ...style } : style}
    />
  )
}
