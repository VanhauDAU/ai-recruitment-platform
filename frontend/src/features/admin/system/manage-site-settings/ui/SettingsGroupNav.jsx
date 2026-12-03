import {
  BookOpenIcon, BotIcon, ClipboardCheckIcon, ClipboardListIcon, DatabaseIcon, FileTextIcon, GlobeIcon, HouseIcon,
  IdCardIcon, LayoutDashboardIcon, MailIcon, PaletteIcon, PhoneIcon, PlugIcon, ShieldIcon, SlidersHorizontalIcon,
  UsersIcon, WrenchIcon,
} from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'

const GROUP_ICONS = {
  brand: PaletteIcon,
  homepage: HouseIcon,
  seo: GlobeIcon,
  contact: PhoneIcon,
  footer: LayoutDashboardIcon,
  blog: BookOpenIcon,
  accounts: IdCardIcon,
  employer: UsersIcon,
  jobs: ClipboardListIcon,
  applications: ClipboardCheckIcon,
  cv: FileTextIcon,
  email: MailIcon,
  ai: BotIcon,
  legal: ShieldIcon,
  retention: DatabaseIcon,
  features: SlidersHorizontalIcon,
  operations: WrenchIcon,
}

function areasOf(groups) {
  return groups.reduce((areas, group) => {
    const area = areas.find((item) => item.key === group.area)
    if (area) area.groups.push(group)
    else areas.push({ key: group.area, label: group.area_label, groups: [group] })
    return areas
  }, [])
}

/** Menu nhóm chia khu bên trái (desktop) / dải chip cuộn ngang (màn hẹp); số = mục khớp tìm kiếm. */
export default function SettingsGroupNav({ groups, activeKey, dirtyGroups, errorGroups, counts, onSelect }) {
  return (
    <nav
      aria-label={m.admin_settings_nav_label()}
      className="sticky top-0 z-10 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1.5 lg:top-3 lg:block lg:p-2"
    >
      {areasOf(groups).map((area) => (
        <div key={area.key} className="contents lg:block lg:not-first:mt-1.5 lg:not-first:border-t lg:not-first:border-line lg:not-first:pt-1.5">
          <p className="mx-2 mt-1.5 mb-1 hidden text-[11px] font-semibold tracking-wide text-fg-subtle uppercase lg:block">{area.label}</p>
          {area.groups.map((group) => {
            const Icon = GROUP_ICONS[group.key] || PlugIcon
            const active = group.key === activeKey
            const dot = errorGroups.has(group.key) ? 'bg-danger' : dirtyGroups.has(group.key) ? 'bg-warning' : null
            return (
              <button
                key={group.key}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onSelect(group.key)}
                className={cx(
                  'flex flex-none items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] text-fg hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand lg:w-full',
                  active && 'bg-brand-soft font-semibold text-brand-strong hover:bg-brand-soft',
                )}
              >
                <Icon aria-hidden className="size-4 flex-none" />
                <span className="whitespace-nowrap lg:min-w-0 lg:flex-1 lg:truncate">{group.label}</span>
                {counts && <span className="text-xs text-fg-subtle tabular-nums">{counts[group.key] || 0}</span>}
                {dot && <span aria-hidden className={cx('size-[7px] flex-none rounded-full', dot)} />}
              </button>
            )
          })}
        </div>
      ))}
    </nav>
  )
}
