import { useId } from 'react'
import { Link } from 'react-router'
import { CountBadge, Tooltip } from '@/shared/ui/core'
import { useShell } from './shell-context'

function NavLink({ item, active }) {
  const { collapsed, closeDrawer } = useShell()
  const link = (
    <Link to={item.to} className="ds-nav__item" aria-current={active ? 'page' : undefined} onClick={closeDrawer}>
      {item.icon && <span className="ds-nav__icon" aria-hidden>{item.icon}</span>}
      <span className="ds-nav__label">{item.label}</span>
      {item.count > 0 && <CountBadge count={item.count} aria-label={item.countLabel} />}
    </Link>
  )
  return collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link
}

function NavList({ items, activeKey, ...props }) {
  return (
    <ul className="ds-nav" {...props}>
      {items.map((item) => (
        item.items
          ? <NavSection key={item.key} section={item} activeKey={activeKey} />
          : <li key={item.key}><NavLink item={item} active={item.key === activeKey} /></li>
      ))}
    </ul>
  )
}

// Nhóm luôn mở, có tiêu đề nhỏ; sidebar thu gọn thì tiêu đề thành đường kẻ phân nhóm.
function NavSection({ section, activeKey }) {
  const id = useId()
  return (
    <li className="ds-nav__section">
      <span id={id} className="ds-nav__heading">{section.label}</span>
      <NavList items={section.items} activeKey={activeKey} aria-labelledby={id} />
    </li>
  )
}

/**
 * Menu điều hướng của AppShell. `items`: mục `{ key, label, icon, to, count?, countLabel? }` hoặc
 * nhóm có tiêu đề `{ key, label, items: [...] }`. `activeKey` là mục đang mở (nơi dùng tự quy
 * trang chi tiết về mục cha).
 */
export default function NavMenu({ items, activeKey }) {
  return <NavList items={items} activeKey={activeKey} />
}
