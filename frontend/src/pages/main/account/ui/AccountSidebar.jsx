import { PlayIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { CANDIDATE_MENU, findGroupKeyByPath } from '@/entities/account/account'

export default function AccountSidebar({ onNavigate }) {
  const { pathname } = useLocation()
  const [openKey, setOpenKey] = useState(() => findGroupKeyByPath(pathname) || CANDIDATE_MENU[0].key)

  const [openedFor, setOpenedFor] = useState(pathname)
  if (openedFor !== pathname) {
    setOpenedFor(pathname)
    const groupKey = findGroupKeyByPath(pathname)
    if (groupKey) setOpenKey(groupKey)
  }

  return (
    <nav
      aria-label="Danh mục tài khoản"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      {CANDIDATE_MENU.map((group) => (
        <SidebarGroup
          key={group.key}
          group={group}
          open={openKey === group.key}
          activePath={pathname}
          onToggle={() => setOpenKey((current) => (current === group.key ? null : group.key))}
          onNavigate={onNavigate}
        />
      ))}
    </nav>
  )
}

function SidebarGroup({ group, open, activePath, onToggle, onNavigate }) {
  const hasActiveChild = group.items.some((item) => item.path === activePath)

  return (
    <div className="border-b border-slate-100 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-3 text-left text-slate-900 transition-colors duration-200 hover:bg-slate-50 sm:gap-3 sm:px-4 sm:py-3.5"
      >
        <span className={`text-lg ${hasActiveChild ? 'text-[var(--brand-primary)]' : 'text-slate-400'}`}>
          {group.icon}
        </span>
        <span className="flex-1 text-sm font-semibold text-slate-900">{group.title}</span>
        <PlayIcon
          aria-hidden
          fill="currentColor"
          strokeWidth={0}
          className={`text-[10px] transition-transform duration-300 ${open ? 'rotate-90' : ''}`}
        />
      </button>

      <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
        <div className="overflow-hidden">
          <ul className="pb-2">
            {group.items.map((item) => (
              <li key={item.key}>
                <SidebarItem item={item} active={item.path === activePath} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function SidebarItem({ item, active, onNavigate }) {
  const base = 'relative flex w-full items-center py-2 pl-10 pr-3 text-left text-sm !text-slate-900 transition-colors duration-200 sm:pl-12 sm:pr-4'
  return (
    <Link
      to={item.path}
      onClick={onNavigate}
      className={`${base} ${
        active
          ? 'bg-[var(--brand-primary-soft)] font-semibold before:absolute before:bottom-1 before:left-0 before:top-1 before:w-1 before:rounded-r-full before:bg-[var(--brand-primary)]'
          : 'hover:bg-[var(--brand-primary-soft)]/60'
      }`}
    >
      {item.label}
    </Link>
  )
}
