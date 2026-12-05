import { EllipsisIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { Button, IconButton, LinkButton, Menu } from '@/shared/ui/core'

function InlineAction({ item, busy }) {
  const { label, icon, danger, disabled: itemDisabled, variant = 'ghost', iconOnly, loading, to, state, href, onSelect, attrs } = item
  const disabled = itemDisabled || busy
  if (iconOnly && !to && !href) {
    return <IconButton size="sm" variant={variant} danger={danger} disabled={disabled} label={label} onClick={onSelect} {...attrs}>{icon}</IconButton>
  }
  if (to !== undefined || href) {
    return (
      <LinkButton size="sm" variant={variant} danger={danger} icon={icon} to={to} state={state} href={href} aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} {...attrs}>
        {iconOnly ? null : label}
      </LinkButton>
    )
  }
  return <Button size="sm" variant={variant} danger={danger} disabled={disabled} loading={loading} icon={icon} onClick={onSelect} {...attrs}>{label}</Button>
}

const isSeparator = (item) => item.type === 'separator'
const trimSeparators = (items) => items.filter((item, index) => (
  !isSeparator(item) || (index > 0 && index < items.length - 1 && !isSeparator(items[index - 1]))
))

export default function RowActions({ items, max = 2, label = m.ui_more_actions(), busy = false }) {
  const visible = items.filter(Boolean)
  const actionable = visible.filter((item) => !item.type)
  if (!actionable.length) return null
  const fits = actionable.length <= max && visible.every((item) => item.type !== 'group')
  const inline = fits ? actionable : actionable.slice(0, max)
  const overflow = fits ? [] : trimSeparators(visible.filter((item) => !inline.includes(item)))
  return (
    <div className="ds-row-actions">
      {inline.map((item) => <InlineAction key={item.key} item={item} busy={busy} />)}
      {overflow.length > 0 && (
        <Menu
          items={overflow}
          trigger={<IconButton size="sm" label={label} disabled={busy}><EllipsisIcon aria-hidden /></IconButton>}
        />
      )}
    </div>
  )
}
