import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import './overlay.css'

function Item({ item }) {
  const content = (
    <>
      {item.icon && <span className="ds-option__icon">{item.icon}</span>}
      <span className="ds-option__text">
        {item.label}
        {item.description && <span className="ds-option__description">{item.description}</span>}
      </span>
    </>
  )
  const className = cx('ds-option', item.danger && 'ds-option--danger', item.selected && 'ds-option--selected')
  if (item.to || item.href) {
    const target = item.to
      ? <Link to={item.to} state={item.state} />
      : <a href={item.href} target="_blank" rel="noopener noreferrer" />
    return <BaseMenu.LinkItem render={target} className={className} disabled={item.disabled}>{content}</BaseMenu.LinkItem>
  }
  return (
    <BaseMenu.Item className={className} disabled={item.disabled} onClick={item.onSelect}>
      {content}
    </BaseMenu.Item>
  )
}

/**
 * Menu thao tác (thay Dropdown). `trigger`: Button/IconButton. `items`: `[{ key, label,
 * icon?, description?, danger?, disabled?, selected?, onSelect? | to? (+ state?) | href? }]`, `{ type: 'separator' }`
 * hoặc nhóm `{ type: 'group', label, items }`. Mục `false`/`null` bị bỏ qua. `open` +
 * `onOpenChange` khi nơi dùng cần biết menu đang mở (giữ nút hiện khi rê ra ngoài).
 */
export default function Menu({ trigger, items = [], align = 'end', side = 'bottom', width, open, onOpenChange, className }) {
  const visible = items.filter(Boolean)
  return (
    <BaseMenu.Root open={open} onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}>
      <BaseMenu.Trigger render={trigger} />
      <BaseMenu.Portal>
        <BaseMenu.Positioner className="ds-positioner" side={side} align={align} sideOffset={4} collisionPadding={8}>
          <BaseMenu.Popup className={cx('ds-popup ds-list', className)} style={width ? { width } : { minWidth: 180 }}>
            {visible.map((item, index) => {
              if (item.type === 'separator') return <BaseMenu.Separator key={item.key ?? `separator-${index}`} className="ds-separator" />
              if (item.type === 'group') {
                return (
                  <BaseMenu.Group key={item.key ?? item.label}>
                    <BaseMenu.GroupLabel className="ds-group-label">{item.label}</BaseMenu.GroupLabel>
                    {item.items.filter(Boolean).map((child) => <Item key={child.key} item={child} />)}
                  </BaseMenu.Group>
                )
              }
              return <Item key={item.key} item={item} />
            })}
          </BaseMenu.Popup>
        </BaseMenu.Positioner>
      </BaseMenu.Portal>
    </BaseMenu.Root>
  )
}
