import { ChevronDownIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { m } from '@/shared/config/i18n'
import { CountBadge, Menu, Tooltip } from '@/shared/ui/core'
import { useShell } from './shell-context'

function ItemContent({ item, hideCount = false }) {
  return (
    <>
      {item.icon && <span className="ds-nav__icon" aria-hidden>{item.icon}</span>}
      <span className="ds-nav__label">{item.label}</span>
      {!hideCount && item.count > 0 && <CountBadge count={item.count} muted={item.countMuted} tone={item.countTone} aria-label={item.countLabel} />}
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

function NavGroup({ item, activeKey, open, onToggle }) {
  const { collapsed, closeDrawer } = useShell()
  const selfActive = Boolean(item.to) && item.activeKey === activeKey
  const containsActive = item.children.some((child) => child.key === activeKey)
  if (collapsed) {
    const own = item.to ? [{ key: item.activeKey, label: item.label, to: item.to }] : []
    return (
      <Menu
        side="right"
        align="start"
        trigger={(
          <button type="button" className="ds-nav__item" data-active={selfActive || containsActive || undefined} aria-label={item.label}>
            <ItemContent item={item} />
          </button>
        )}
        items={[...own, ...item.children.map((child) => ({ key: child.key, label: child.label, to: child.to }))]}
      />
    )
  }
  const collapsedActive = containsActive && !open ? '' : undefined
  return (
    <>
      {item.to ? (
        // Nhóm có trang riêng: bấm tên vào trang, chỉ mũi tên mới mở/thu mục con.
        <div className="ds-nav__row">
          <Link
            to={item.to}
            className="ds-nav__item ds-nav__item--parent"
            aria-current={selfActive ? 'page' : undefined}
            data-active={collapsedActive}
            onClick={closeDrawer}
          >
            <ItemContent item={item} />
          </Link>
          <button
            type="button"
            className="ds-nav__toggle"
            aria-expanded={open}
            aria-label={m.ui_nav_group_toggle({ label: item.label })}
            onClick={onToggle}
          >
            <ChevronDownIcon aria-hidden className="ds-nav__chevron" />
          </button>
        </div>
      ) : (
        <button type="button" className="ds-nav__item" aria-expanded={open} data-active={collapsedActive} onClick={onToggle}>
          <ItemContent item={item} hideCount={open} />
          <ChevronDownIcon aria-hidden className="ds-nav__chevron" />
        </button>
      )}
      {/* Luôn gắn để thu/mở trượt mượt; `inert` khi thu để mục con không nhận focus. */}
      <div className="ds-nav__collapse" data-open={open || undefined} inert={!open}>
        <ul className="ds-nav__children">
          {item.children.map((child) => (
            <li key={child.key}>
              <Link to={child.to} className="ds-nav__item" aria-current={child.key === activeKey ? 'page' : undefined} onClick={closeDrawer}>
                <ItemContent item={child} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

/**
 * Menu điều hướng của AppShell. `items`: `[{ key, label, icon, to, count?, countLabel?, countMuted?, countTone? }]`
 * (`countMuted`: số xám cho việc chưa gấp; `countTone="brand"`: số màu thương hiệu cho việc mới, không khẩn), nhóm mở/thu `{ key, label, icon, children: [...] }` (tự
 * mở khi đang ở trang con, đang mở thì ẩn số tổng; sidebar thu gọn thì thành menu bật ra). Nhóm có
 * trang riêng thêm `to` + `activeKey` (khóa trang đó): bấm tên là vào trang, mũi tên mới mở/thu,
 * `{ type: 'divider' }`. `activeKey` là mục đang mở (nơi dùng tự quy trang chi tiết về mục cha).
 * `accordion`: mỗi lúc chỉ mở một nhóm, mở nhóm này thì nhóm kia tự thu (menu nhiều nhóm vẫn gọn).
 * `defaultOpenKey`: nhóm mở sẵn khi trang hiện tại không thuộc nhóm nào (kể cả khi nhóm hiện ra sau).
 * `openAll`: mọi nhóm mở sẵn khi vào trang (menu ít nhóm, thấy hết mục con mà không phải bấm).
 */
export default function NavMenu({ items, activeKey, accordion = false, defaultOpenKey, openAll = false }) {
  const activeGroup = items.find((item) => item.children?.some((child) => child.key === activeKey))?.key
  const [openKeys, setOpenKeys] = useState(() => {
    if (openAll) return new Set(items.filter((item) => item.children).map((item) => item.key))
    const initial = activeGroup ?? defaultOpenKey
    return new Set(initial ? [initial] : [])
  })
  const [seenGroup, setSeenGroup] = useState(activeGroup)
  const [seenDefault, setSeenDefault] = useState(defaultOpenKey)
  // Vào trang con của nhóm khác thì mở nhóm đó (cập nhật trong render khi trang đổi).
  if (seenGroup !== activeGroup) {
    setSeenGroup(activeGroup)
    if (activeGroup) setOpenKeys((current) => (accordion ? new Set([activeGroup]) : new Set([...current, activeGroup])))
  }
  // Nhóm mở sẵn xuất hiện muộn (như hàng chờ chỉ hiện khi có việc) thì mở nếu chưa nhóm nào mở.
  if (seenDefault !== defaultOpenKey) {
    setSeenDefault(defaultOpenKey)
    if (defaultOpenKey && !activeGroup) setOpenKeys((current) => (current.size ? current : new Set([defaultOpenKey])))
  }
  const toggle = (key) => setOpenKeys((current) => {
    if (current.has(key)) {
      const next = new Set(current)
      next.delete(key)
      return next
    }
    return accordion ? new Set([key]) : new Set([...current, key])
  })

  return (
    <ul className="ds-nav">
      {items.map((item, index) => {
        if (item.type === 'divider') return <li key={item.key ?? `divider-${index}`} className="ds-nav__divider" role="separator" />
        return (
          <li key={item.key}>
            {item.children
              ? <NavGroup item={item} activeKey={activeKey} open={openKeys.has(item.key)} onToggle={() => toggle(item.key)} />
              : <NavLink item={item} active={item.key === activeKey} />}
          </li>
        )
      })}
    </ul>
  )
}
