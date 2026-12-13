import { LoaderCircle } from 'lucide-react'
import { siGooglemeet } from 'simple-icons'
import { cx } from '@/shared/lib/cx'
import GoogleLogo from './GoogleLogo'
import './google-button.css'

function MeetLogo({ className }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill={`#${siGooglemeet.hex}`}>
      <path d={siGooglemeet.path} />
    </svg>
  )
}

const LOGOS = { google: GoogleLogo, meet: MeetLogo }

/**
 * Nút theo kiểu Google (nền sáng, viền mảnh, logo màu). Có ``href`` thì là link mở tab mới.
 * Chữ dài tự xuống dòng trong khung, không đẩy vỡ bố cục chứa nó.
 */
export default function GoogleButton({ logo = 'google', href, loading = false, disabled = false, block = false, className, children, ...props }) {
  const Logo = LOGOS[logo]
  const classes = cx('g-btn', block && 'g-btn--block', className)
  const content = (
    <>
      {loading ? <LoaderCircle aria-hidden className="g-btn__logo g-btn__spin" /> : <Logo className="g-btn__logo" />}
      <span className="g-btn__label">{children}</span>
    </>
  )
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...props}>{content}</a>
  return (
    <button type="button" disabled={disabled || loading} aria-busy={loading || undefined} className={classes} {...props}>
      {content}
    </button>
  )
}
