import { useQuery } from '@tanstack/react-query'
import { BadgeDollarSignIcon, BookIcon, BookOpenIcon, ChartLineIcon, ChevronDownIcon, ChevronRightIcon, CompassIcon, LightbulbIcon, RocketIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { blogCategoryPath, blogPostPath, blogQueries } from '@/entities/content/blog'
import { BrandLogo } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { LinkButton, Sheet } from '@/shared/ui/core'
import { flattenMenuItems, isMenuActive } from '../model/header-navigation-config'

const HANDBOOK_ICONS = [CompassIcon, LightbulbIcon, BadgeDollarSignIcon, BookOpenIcon, RocketIcon, ChartLineIcon]

/** Đường chân trời nhiều màu cho nút ProCV City. */
function CityIcon() {
  const id = useId()
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ width: 20, height: 20 }}>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2ee07f" />
          <stop offset="1" stopColor="#00924a" />
        </linearGradient>
      </defs>
      <circle cx="18.4" cy="5.6" r="3.4" fill="#ffc53d" />
      <path d="M12 .8v2.4" stroke="#00924a" strokeWidth="1.2" strokeLinecap="round" />
      <rect x="8.6" y="3" width="6.8" height="19" rx="1.2" fill={`url(#${id}t)`} />
      <rect x="1.6" y="9.4" width="7.6" height="12.6" rx="1.2" fill="#7fe3a8" />
      <rect x="14.8" y="11.6" width="7.6" height="10.4" rx="1.2" fill="#0a7a3f" />
      <g fill="#fff4c2">
        <rect x="10.2" y="6" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="6" width="1.4" height="1.4" rx=".3" />
        <rect x="10.2" y="9.2" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="9.2" width="1.4" height="1.4" rx=".3" />
        <rect x="10.2" y="12.4" width="1.4" height="1.4" rx=".3" /><rect x="12.4" y="12.4" width="1.4" height="1.4" rx=".3" />
        <rect x="16.6" y="14.4" width="1.4" height="1.4" rx=".3" /><rect x="19.2" y="14.4" width="1.4" height="1.4" rx=".3" />
        <rect x="16.6" y="17.4" width="1.4" height="1.4" rx=".3" /><rect x="19.2" y="17.4" width="1.4" height="1.4" rx=".3" />
      </g>
      <g fill="#00924a" opacity=".55">
        <rect x="3.4" y="12" width="1.4" height="1.4" rx=".3" /><rect x="6" y="12" width="1.4" height="1.4" rx=".3" />
        <rect x="3.4" y="15.2" width="1.4" height="1.4" rx=".3" /><rect x="6" y="15.2" width="1.4" height="1.4" rx=".3" />
      </g>
      <rect x="10.8" y="18.4" width="2.4" height="3.6" rx=".6" fill="#ffc53d" />
    </svg>
  )
}

function NavigationItem({ item, onSelect, mobile = false }) {
  return (
    <button
      onClick={() => onSelect(item)}
      className={mobile
        ? 'flex w-full cursor-pointer items-center gap-2 py-2 pl-8 pr-5 text-left text-sm text-gray-600 hover:text-[var(--brand-primary)]'
        : 'group flex cursor-pointer items-center gap-2 py-1.5 text-left text-sm leading-snug text-gray-700 hover:text-[var(--brand-primary)]'}
    >
      {item.icon && (
        <span className="shrink-0 text-[var(--brand-primary)] text-base">{item.icon}</span>
      )}
      <span className={mobile ? '' : 'max-w-[220px]'}>{item.label}</span>
      {item.badge && (
        <span className="shrink-0 rounded border border-[#b7eb8f] bg-[#f6ffed] px-[7px] text-[10px] leading-4 text-[#389e0d]">
          {item.badge}
        </span>
      )}
      {!mobile && (
        <ChevronRightIcon className="shrink-0 -translate-x-1 text-[10px] opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100" />
      )}
    </button>
  )
}

export function DesktopNavigation({ menus, openKey, pathname, onOpen, onSelect }) {
  return (
    <nav
      className="hidden flex-1 items-stretch gap-6 text-sm font-medium text-gray-700 md:flex"
      onMouseLeave={() => onOpen(null)}
    >
      {menus.map((menu) => {
        const active = isMenuActive(menu, pathname)
        const open = openKey === menu.key
        return (
          <div
            key={menu.key}
            className="relative flex items-center"
            onMouseEnter={() => onOpen(menu.key)}
          >
            <button
              type="button"
              onClick={() => onOpen(menu.key)}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-current={active ? 'page' : undefined}
              className={`relative flex h-16 cursor-pointer items-center gap-1 px-1 transition ${
                active || open ? 'text-[var(--brand-primary)]' : 'hover:text-[var(--brand-primary)]'
              }`}
            >
              {menu.label}
              <ChevronDownIcon className={`text-[10px] transition-transform ${open ? 'rotate-180' : ''}`} />
              <span className={`absolute bottom-0 left-0 h-0.5 rounded-full bg-[var(--brand-primary)] transition-all duration-200 ${
                active ? 'w-full opacity-100' : 'w-0 opacity-0'
              }`} />
            </button>

            {open && (
              menu.key === 'handbook'
                ? <HandbookDropdown onSelect={onSelect} />
                : <StandardDropdown menu={menu} onSelect={onSelect} />
            )}
          </div>
        )
      })}
      <LinkButton
        href="/kham-pha/"
        variant="outline"
        size="sm"
        shape="round"
        icon={<CityIcon />}
        className="hidden self-center xl:pointer-fine:inline-flex"
        onMouseEnter={() => onOpen(null)}
      >
        {m.candidate_header_discover_procv()}
      </LinkButton>
    </nav>
  )
}

function GroupSkeleton({ className = '' }) {
  return Array.from({ length: 4 }).map((_, index) => (
    <div key={index} className={`my-2 h-4 w-40 animate-pulse rounded bg-slate-100 ${className}`} />
  ))
}

const GROUP_GRID = { 2: 'grid grid-cols-2 gap-x-8', 3: 'grid grid-cols-3 gap-x-6' }

function MenuGroup({ group, onSelect }) {
  const [expanded, setExpanded] = useState(false)
  const collapsed = Boolean(group.limit) && !expanded && group.items.length > group.limit
  const items = collapsed ? group.items.slice(0, group.limit) : group.items
  return (
    <div>
      {group.title && (
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
          {group.title}
        </p>
      )}
      <div className={GROUP_GRID[group.cols] || ''}>
        {group.loading
          ? <GroupSkeleton />
          : items.map((item) => (
            <NavigationItem key={item.label} item={item} onSelect={onSelect} />
          ))}
      </div>
      {collapsed && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-1 inline-flex cursor-pointer items-center gap-1 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
        >
          {m.candidate_header_view_all({ total: group.items.length })} <ChevronDownIcon className="text-[10px]" />
        </button>
      )}
    </div>
  )
}

function StandardDropdown({ menu, onSelect }) {
  return (
    <div className="absolute left-0 top-full z-40 flex w-max max-w-[calc(100vw-3rem)] divide-x divide-gray-100 rounded-xl border border-gray-100 bg-white py-4 shadow-xl">
      {menu.columns.map((column, columnIndex) => (
        <div key={columnIndex} className="space-y-5 px-6">
          {column.map((group, groupIndex) => (
            <MenuGroup key={groupIndex} group={group} onSelect={onSelect} />
          ))}
        </div>
      ))}
    </div>
  )
}

function HandbookDropdown({ onSelect }) {
  const { data: categories = [] } = useQuery(blogQueries.categories())
  const { data: featured = [] } = useQuery({ ...blogQueries.home(), select: (data) => (data?.featured || []).slice(0, 2) })

  return (
    <div className="absolute left-0 top-full z-40 grid w-[min(52rem,calc(100vw-24.5rem))] grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] overflow-hidden rounded-xl border border-gray-100 bg-white shadow-xl">
      <div className="border-r border-slate-100 p-4">
        <div className="space-y-0.5">
          {categories.length > 0 ? categories.map((category, index) => {
            const Icon = HANDBOOK_ICONS[index % HANDBOOK_ICONS.length]
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => onSelect({ to: blogCategoryPath(category.slug) })}
                className="group flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-slate-700 transition hover:bg-[var(--brand-primary-soft)] hover:text-[var(--brand-primary)]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm text-[var(--brand-primary)] transition group-hover:bg-white">
                  <Icon />
                </span>
                <span className="truncate">{category.name}</span>
              </button>
            )
          }) : (
            Array.from({ length: 6 }).map((_, index) => <div key={index} className="h-11 animate-pulse rounded-lg bg-slate-100" />)
          )}
        </div>
      </div>

      <div className="p-5">
        <h3 className="text-sm font-bold text-slate-800">Bài viết nổi bật</h3>
        <div className="mt-3 space-y-3">
          {featured.length > 0 ? featured.map((post) => (
            <button
              key={post.public_id}
              type="button"
              onClick={() => onSelect({ to: blogPostPath(post.slug) })}
              className="group flex w-full cursor-pointer gap-3 rounded-xl p-1 text-left transition hover:bg-slate-50"
            >
              <span className="h-[76px] w-[112px] shrink-0 overflow-hidden rounded-lg bg-slate-100">
                {post.thumbnail_url ? (
                  <img src={post.thumbnail_url} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-lg font-black text-[var(--brand-primary)]/35"><BookIcon /></span>
                )}
              </span>
              <span className="min-w-0 pt-0.5">
                <span className="line-clamp-2 block text-sm font-semibold leading-5 text-slate-700 transition group-hover:text-[var(--brand-primary)]">{post.title}</span>
                {post.excerpt && <span className="mt-1 line-clamp-2 block text-xs leading-4 text-slate-500">{post.excerpt}</span>}
              </span>
            </button>
          )) : (
            Array.from({ length: 2 }).map((_, index) => <div key={index} className="h-[76px] animate-pulse rounded-xl bg-slate-100" />)
          )}
        </div>
        <button
          type="button"
          onClick={() => onSelect({ to: '/blog' })}
          className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-[var(--brand-primary)] transition hover:gap-3"
        >
          Xem thêm bài viết nổi bật <ChevronRightIcon className="text-xs" />
        </button>
      </div>
    </div>
  )
}

export function MobileNavigation({ children, menus, open, openKey, onClose, onOpen, onSelect }) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      side="left"
      closePlacement="start"
      flush
      title={<BrandLogo variant="full" imageClassName="h-8 max-w-[160px]" />}
      className="[--ds-sheet-width:300px] md:hidden"
    >
      <nav className="flex flex-col py-1">
        {menus.map((menu) => {
          const expanded = openKey === menu.key
          return (
            <div key={menu.key} className="border-b border-gray-100">
              <button
                onClick={() => onOpen(expanded ? null : menu.key)}
                className="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left text-base font-semibold text-gray-800"
              >
                {menu.label}
                <ChevronDownIcon className={`text-xs transition-transform ${expanded ? 'rotate-180' : ''}`} />
              </button>
              <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                  <div className="pb-2">
                    {flattenMenuItems(menu).map((item) => (
                      <NavigationItem key={item.label} item={item} onSelect={onSelect} mobile />
                    ))}
                    {menu.columns.some((column) => column.some((group) => group.loading)) && <GroupSkeleton className="ml-8" />}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </nav>
      {children}
    </Sheet>
  )
}
