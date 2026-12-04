import { LoaderCircle } from 'lucide-react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import { buttonClass } from './button-class'
import './button.css'

function Content({ icon, iconRight, loading, children }) {
  return (
    <>
      {loading ? <LoaderCircle aria-hidden className="ds-spin" /> : icon}
      {children}
      {iconRight}
    </>
  )
}

export default function Button({
  variant = 'secondary',
  size = 'md',
  shape,
  danger = false,
  block = false,
  loading = false,
  disabled = false,
  icon,
  iconRight,
  type = 'button',
  className,
  children,
  ref,
  ...props
}) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, shape, danger, block, className })}
      {...props}
    >
      <Content icon={icon} iconRight={iconRight} loading={loading}>{children}</Content>
    </button>
  )
}

export function IconButton({ label, variant = 'ghost', size = 'md', danger = false, className, type = 'button', children, ref, ...props }) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={buttonClass({ variant, size, danger, iconOnly: true, className })}
      {...props}
    >
      {children}
    </button>
  )
}

export function LinkButton({ to, href, variant = 'secondary', size = 'md', shape, danger = false, block = false, icon, iconRight, className, children, ...props }) {
  const classes = buttonClass({ variant, size, shape, danger, block, className })
  const content = <Content icon={icon} iconRight={iconRight}>{children}</Content>
  if (to !== undefined) return <Link to={to} className={classes} {...props}>{content}</Link>
  return <a href={href} target="_blank" rel="noopener noreferrer" className={classes} {...props}>{content}</a>
}

export function TextLink({ to, href, quiet = false, className, children, ...props }) {
  const classes = cx('ds-link', quiet && 'ds-link--quiet', className)
  if (to !== undefined) return <Link to={to} className={classes} {...props}>{children}</Link>
  return <a href={href} className={classes} {...props}>{children}</a>
}
