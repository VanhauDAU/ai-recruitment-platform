import { FilterIcon } from 'lucide-react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatNumber } from '@/shared/lib/format'
import { Badge, Button, CountBadge, DateRangePicker, Field, Popover, PopoverClose, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import {
  activeQuickChipKey,
  formatRangeChip,
  hasNonDefaultFilters,
  kindOptions,
  roleOptions,
  slaOptions,
  statusOptions,
} from '../model/data-request-filters'

// Mỗi lọc nhanh đặt lại cả nhóm trạng thái/thời hạn để không chồng điều kiện mâu thuẫn.
const QUICK_FILTERS = {
  '': { status: '', sla: '', export_active: '' },
  due_soon: { status: '', sla: 'due_soon', export_active: '' },
  export_active: { status: 'completed', kind: '', sla: '', export_active: 'true' },
  cancelled: { status: 'cancelled', sla: '', export_active: '' },
}

const exportColumns = () => [
  { key: 'public_id', label: m.admin_privacy_csv_id() },
  { label: m.admin_privacy_csv_account_id(), value: (row) => row.account.public_id },
  { label: m.admin_privacy_csv_email(), value: (row) => row.account.email },
  { label: m.admin_privacy_csv_name(), value: (row) => row.account.full_name },
  {
    label: m.admin_privacy_csv_role(),
    value: (row) => (row.account.role === 'employer' ? m.admin_privacy_role_employer() : m.admin_privacy_role_candidate()),
  },
  { key: 'kind_label', label: m.admin_privacy_csv_kind() },
  { key: 'status_label', label: m.admin_privacy_csv_status() },
  { key: 'note', label: m.admin_privacy_csv_note() },
  { label: m.admin_privacy_csv_created(), value: (row) => formatDateTime(row.created_at) },
  { label: m.admin_privacy_csv_deadline(), value: (row) => formatDateTime(row.sla_deadline_at) },
  { key: 'handled_by_email', label: m.admin_privacy_csv_handled_by() },
  { label: m.admin_privacy_csv_handled_at(), value: (row) => formatDateTime(row.handled_at) },
  { key: 'resolution_note', label: m.admin_privacy_csv_resolution() },
]

function AdvancedFilters({ filters, onSet }) {
  const count = [filters.sla, filters.created_from || filters.created_to].filter(Boolean).length
  return (
    <Popover
      align="end"
      title={m.admin_privacy_advanced_title()}
      trigger={(
        <Button icon={<FilterIcon aria-hidden />} iconRight={<CountBadge count={count} />}>
          {m.admin_privacy_advanced()}
        </Button>
      )}
    >
      <div className="grid gap-3 pt-1">
        <Field label={m.admin_privacy_sla_filter_label()}>
          <Select
            options={slaOptions()}
            value={filters.sla}
            onChange={(sla) => onSet({ sla, ...(sla && { status: '', export_active: '' }) })}
          />
        </Field>
        <Field label={m.admin_privacy_date_range_label()}>
          <DateRangePicker
            value={{ from: filters.created_from, to: filters.created_to }}
            onChange={(range) => onSet({ created_from: range?.from || '', created_to: range?.to || '' })}
          />
        </Field>
        <div className="flex justify-between gap-2 border-t border-line pt-3">
          <Button size="sm" variant="ghost" onClick={() => onSet({ sla: '', created_from: '', created_to: '' })}>
            {m.admin_privacy_advanced_reset()}
          </Button>
          <PopoverClose render={<Button size="sm" variant="primary" />}>{m.admin_privacy_advanced_done()}</PopoverClose>
        </div>
      </div>
    </Popover>
  )
}

/** Tìm kiếm, lọc trạng thái/loại/vai trò, lọc nâng cao, lọc nhanh và nút dữ liệu của hàng chờ. */
export default function DataRequestToolbar({ list, filters, summary, rows, onRefresh, refreshing }) {
  const applied = [
    filters.sla && {
      key: 'sla',
      label: `${m.admin_privacy_sla_filter_label()}: ${slaOptions().find((option) => option.value === filters.sla)?.label}`,
      clear: { sla: '' },
    },
    (filters.created_from || filters.created_to) && {
      key: 'range',
      label: `${m.admin_privacy_date_range_label()}: ${formatRangeChip(filters.created_from, filters.created_to)}`,
      clear: { created_from: '', created_to: '' },
    },
  ].filter(Boolean)
  const quickCount = (key) => (summary ? formatNumber(summary[key]) : undefined)

  return (
    <>
      <Toolbar
        start={(
          <SearchInput
            aria-label={m.admin_privacy_search_aria()}
            placeholder={m.admin_privacy_search_placeholder()}
            value={list.search}
            onChange={list.setSearch}
          />
        )}
        end={(
          <DataActions
            rows={rows}
            columns={exportColumns()}
            filename={`yeu-cau-du-lieu-ca-nhan-trang-${list.page}`}
            exportLabel={m.admin_privacy_export_csv_scope({ count: rows.length, page: list.page })}
            onRefresh={onRefresh}
            refreshing={refreshing}
          />
        )}
      >
        <Select
          className="w-full sm:w-44"
          aria-label={m.admin_privacy_filter_status()}
          options={statusOptions()}
          value={filters.status}
          onChange={(status) => list.set({
            status: status === 'pending' ? '' : status,
            ...(status !== 'pending' && { sla: '' }),
            ...(status !== 'completed' && { export_active: '' }),
          })}
        />
        <Select
          className="w-full sm:w-40"
          aria-label={m.admin_privacy_filter_kind()}
          options={kindOptions()}
          value={filters.kind}
          onChange={(kind) => list.set({ kind, ...(kind === 'erasure' && { export_active: '' }) })}
        />
        <Select
          className="w-full sm:w-40"
          aria-label={m.admin_privacy_filter_role()}
          options={roleOptions()}
          value={filters.role}
          onChange={(role) => list.set({ role })}
        />
        <AdvancedFilters filters={filters} onSet={list.set} />
      </Toolbar>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <FilterChips
          label={m.admin_privacy_quick_label()}
          ariaLabel={m.admin_privacy_quick_aria()}
          value={activeQuickChipKey(filters)}
          onChange={(key) => list.set(QUICK_FILTERS[key])}
          items={[
            { value: 'due_soon', label: m.admin_privacy_chip_due_soon(), count: quickCount('due_soon') },
            { value: 'export_active', label: m.admin_privacy_chip_export_active(), count: quickCount('export_active') },
            { value: 'cancelled', label: m.admin_privacy_chip_cancelled(), count: quickCount('cancelled') },
          ]}
        />
        {applied.map((item) => (
          <Badge key={item.key} variant="outline" onRemove={() => list.set(item.clear)}>{item.label}</Badge>
        ))}
        {hasNonDefaultFilters(filters) && (
          <Button size="sm" variant="ghost" className="ml-auto" onClick={list.clear}>{m.admin_privacy_clear_filters()}</Button>
        )}
      </div>
    </>
  )
}
