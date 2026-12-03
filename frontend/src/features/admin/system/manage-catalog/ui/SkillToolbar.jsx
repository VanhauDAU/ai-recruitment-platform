import { NetworkIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Button, Combobox, Input, Select } from '@/shared/ui/core'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import { CLEANUP_FILTERS, SOURCE_LABELS, STATUS_OPTIONS } from '../model/catalog'

// Mục '' mang tên ô ("Nguồn") để bỏ lọc.
const SOURCE_OPTIONS = [
  { value: '', label: m.admin_catalog_source() },
  ...Object.entries(SOURCE_LABELS).map(([value, label]) => ({ value, label: label() })),
]
const FILTER_CLASS = 'min-w-36 flex-1 sm:flex-none sm:w-40'

/** Thanh tìm/lọc kỹ năng và dải "Cần dọn" (chỉ hiện chip còn việc). */
export default function SkillToolbar({ list, summary, options, searchRef, onAdd, onGroups, dataActions }) {
  const { filters } = list
  const cleanupKeys = Object.keys(CLEANUP_FILTERS).filter((key) => summary?.[key] > 0 || filters.cleanup === key)

  return (
    <>
      <Toolbar
        start={(
          <Input
            ref={searchRef}
            prefix={<SearchIcon aria-hidden />}
            suffix={<kbd className="hidden rounded border border-line px-1 font-mono text-[11px] text-fg-subtle md:inline">/</kbd>}
            placeholder={m.admin_catalog_search_placeholder()}
            aria-label={m.admin_catalog_search_placeholder()}
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
            onClear={() => list.setSearch('')}
          />
        )}
        end={(
          <>
            <Button icon={<NetworkIcon aria-hidden />} onClick={onGroups}>{m.admin_catalog_groups()}</Button>
            <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={onAdd}>{m.admin_catalog_add_skill()}</Button>
            {dataActions}
          </>
        )}
      >
        <Combobox
          aria-label={m.admin_catalog_col_group()}
          placeholder={m.admin_catalog_col_group()}
          options={options}
          value={filters.group ? Number(filters.group) : ''}
          onChange={(group) => list.set({ group })}
          className={FILTER_CLASS}
        />
        <Select
          aria-label={m.admin_catalog_source()}
          options={SOURCE_OPTIONS}
          value={filters.source}
          onChange={(source) => list.set({ source })}
          className={FILTER_CLASS}
        />
        <Select
          aria-label={m.admin_catalog_status()}
          options={STATUS_OPTIONS}
          value={filters.status || 'active'}
          onChange={(status) => list.set({ status: status === 'active' ? '' : status })}
          className={FILTER_CLASS}
        />
      </Toolbar>
      {cleanupKeys.length > 0 && (
        <FilterChips
          label={m.admin_catalog_cleanup()}
          value={filters.cleanup}
          onChange={(cleanup) => list.set({ cleanup })}
          items={cleanupKeys.map((key) => ({ value: key, label: CLEANUP_FILTERS[key].label(formatNumber(summary?.[key] ?? 0)) }))}
          className="border-b border-line px-3 py-2"
        />
      )}
    </>
  )
}
