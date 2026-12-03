import { useQuery } from '@tanstack/react-query'
import { SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { getAdminSettings } from '@/features/admin/system/manage-site-settings'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { CountBadge, Dialog } from '@/shared/ui/core'
import { searchDestinations } from '../model/search-destinations'
import './admin-shell.css'

const LISTBOX_ID = 'admin-palette-results'
const SETTINGS_GROUPS_KEY = ['admin', 'settings', 'groups']

/** Nhóm cấu hình là tab trong một trang; đưa vào đây để vẫn tới được trong một bước. */
function useSettingsDestinations(enabled) {
  const settings = useQuery({ queryKey: SETTINGS_GROUPS_KEY, queryFn: getAdminSettings, enabled, staleTime: 5 * 60_000 })
  return useMemo(() => (settings.data?.groups || []).map((group) => ({
    key: `settings-${group.key}`,
    label: group.label,
    breadcrumb: [m.admin_nav_settings(), group.label],
    href: adminPath(`/cau-hinh?group=${group.key}`),
  })), [settings.data])
}

/**
 * Nhảy nhanh tới mọi trang quản trị (⌘K / Ctrl+K hoặc nút tìm trên thanh trên). `destinations` là
 * các mục lá của menu (`{ key, label, breadcrumb, href, badgeCount?, badgeOverdue? }`).
 */
export default function AdminCommandPalette({ open, destinations, isSuperuser, onClose }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const settingsDestinations = useSettingsDestinations(open && isSuperuser)
  const results = useMemo(
    () => searchDestinations([...destinations, ...settingsDestinations], query),
    [destinations, settingsDestinations, query],
  )
  const active = Math.min(cursor, Math.max(results.length - 1, 0))

  const close = () => {
    setQuery('')
    setCursor(0)
    onClose()
  }
  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setCursor((active + step + results.length) % Math.max(results.length, 1))
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault()
      navigate(results[active].href)
      close()
    }
  }

  return (
    <Dialog open={open} onClose={close} label={m.admin_nav_search_title()} size="lg" closable={false} className="admin-palette" bodyClassName="admin-palette__body">
      <label className="admin-palette__search">
        <SearchIcon aria-hidden />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label={m.admin_nav_search_title()}
          aria-expanded="true"
          aria-controls={LISTBOX_ID}
          aria-activedescendant={results[active] ? `admin-palette-${results[active].key}` : undefined}
          placeholder={m.admin_nav_search_placeholder()}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setCursor(0)
          }}
          onKeyDown={onKeyDown}
        />
      </label>
      {results.length ? (
        <ul id={LISTBOX_ID} role="listbox" aria-label={m.admin_nav_search_title()} className="admin-palette__results">
          {results.map((destination, index) => (
            <li key={destination.key} id={`admin-palette-${destination.key}`} role="option" aria-selected={index === active}>
              <Link
                to={destination.href}
                tabIndex={-1}
                className="admin-palette__item"
                data-active={index === active || undefined}
                onMouseMove={() => setCursor(index)}
                onClick={close}
              >
                <span className="admin-palette__label">{destination.label}</span>
                {destination.breadcrumb.length > 1 && (
                  <span className="admin-palette__trail">{destination.breadcrumb.slice(0, -1).join(' › ')}</span>
                )}
                <CountBadge count={destination.badgeCount} muted={!destination.badgeOverdue} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="admin-palette__empty">{m.admin_nav_search_empty()}</p>
      )}
      <p className="admin-palette__hint" aria-hidden>{m.admin_nav_search_hint()}</p>
    </Dialog>
  )
}
