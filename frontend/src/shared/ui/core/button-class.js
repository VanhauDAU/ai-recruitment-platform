import { cx } from '@/shared/lib/cx'

export function buttonClass({ variant = 'secondary', size = 'md', shape, danger = false, block = false, iconOnly = false, className } = {}) {
  return cx(
    'ds-btn',
    `ds-btn--${variant}`,
    size !== 'md' && `ds-btn--${size}`,
    shape === 'round' && 'ds-btn--round',
    danger && 'ds-btn--danger',
    block && 'ds-btn--block',
    iconOnly && 'ds-btn--icon',
    className,
  )
}
