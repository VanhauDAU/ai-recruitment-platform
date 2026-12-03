import { ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { CountBadge, Menu, Tooltip } from '@/shared/ui/core'
import { useShell } from './shell-context'

function ItemContent({ item, hideCount = false }) {
  return (
    <>
      {item.icon && <span className="ds-nav__icon" aria-hidden>{item.icon}</span>}
      <span className="ds-nav__label">{item.label}</span>
      {!hideCount && item.count > 0 && <CountBadge count={item.count} muted={item.countMuted} aria-label={item.countLabel} />}
    </>
  )
}

function NavLink({ item, active }) {
  const { collapsed, closeDrawer } = useShell()
  const link = (
    <Link to={item.to} className="ds-nav__item" aria-current={active ? 'page' : undefined} onClick={closeDrawer}>
      <ItemContent item={item} />
    </Link>
  )
  return collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link
}

function NavGroup({ item, activeKey }) {
  const { collapsed, closeDrawer } = useShell()
  const containsActive = item.children.some((child) => child.key === activeKey)
  const [open, setOpen] = useState(containsActive)
  const [seenActive, setSeenActive] = useState(containsActive)
  // Vào một trang con thì mở nhóm của nó (cập nhật trong render khi trang đổi).
  if (containsActive !== seenActive) {
    setSeenActive(containsActive)
    if (containsActive) setOpen(true)
  }
  if (collapsed) {
    return (
      <Menu
        side="right"
        align="start"
        trigger={(
          <button type="button" className="ds-nav__item" data-active={containsActive || undefined} aria-label={item.label}>
            <ItemContent item={item} />
          </button>
        )}
        items={item.children.map((child) => ({ key: child.key, label: child.label, to: child.to }))}
      />
    )
  }
  return (
    <>
      <button
        type="button"
        className="ds-nav__item"
        aria-expanded={open}
        data-active={containsActive && !open ? '' : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <ItemContent item={item} hideCount={open} />
        <ChevronRightIcon aria-hidden className="ds-nav__chevron" />
      </button>
      {open && (
        <ul className="ds-nav__children">
          {item.children.map((child) => (
            <li key={child.key}>
              <Link to={child.to} className="ds-nav__item" aria-current={child.key === activeKey ? 'page' : undefined} onClick={closeDrawer}>
                <ItemContent item={child} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/**
 * Menu điều hướng của AppShell. `items`: `[{ key, label, icon, to, count?, countLabel?, countMuted? }]`
 * (`countMuted`: số xám cho việc chưa gấp), nhóm mở/thu `{ key, label, icon, children: [...] }` (tự
 * mở khi đang ở trang con, đang mở thì ẩn số tổng; sidebar thu gọn thì thành menu bật ra),
 * `{ type: 'divider' }`. `activeKey` là mục đang mở (nơi dùng tự quy trang chi
 * tiết về mục cha).
 */
export default function NavMenu({ items, activeKey }) {
  return (
    <ul className="ds-nav">
      {items.map((item, index) => {
        if (item.type === 'divider') return <li key={item.key ?? `divider-${index}`} className="ds-nav__divider" role="separator" />
        return (
          <li key={item.key}>
            {item.children ? <NavGroup item={item} activeKey={activeKey} /> : <NavLink item={item} active={item.key === activeKey} />}
          </li>
        )
      })}
    </ul>
  )
}
