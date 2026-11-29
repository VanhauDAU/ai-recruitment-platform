import { FilterOutlined, SearchOutlined } from '@ant-design/icons'
import { Badge, Button, DatePicker, Drawer, Grid, Input, Popover, Select, Tag } from 'antd'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import dayjs from '@/shared/lib/dayjs'
import { AdminDataActions } from '@/shared/ui/admin'
import WorkspaceQuickFilters from '@/shared/ui/workspace-list/WorkspaceQuickFilters'
import {
  activeQuickChipKey,
  formatRangeChip,
  hasNonDefaultFilters,
  kindOptions,
  orderingOptions,
  roleOptions,
  slaOptions,
  statusOptions,
} from '../model/data-request-filters'

function slaLabel(value) {
  return slaOptions().find((option) => option.value === value)?.label || value
}

function AdvancedFilterContent({ filters, onPatch, onDone }) {
  const rangeValue = filters.createdFrom && filters.createdTo
    ? [dayjs(filters.createdFrom), dayjs(filters.createdTo)]
    : null

  return (
    <div className="drq-filter-popover">
      <div className="drq-filter-field">
        <span>{m.admin_privacy_sla_filter_label()}</span>
        <Select
          aria-label={m.admin_privacy_filter_sla()}
          onChange={(value) => onPatch({
            sla: value || '',
            ...(value ? { status: 'pending', export_active: '' } : {}),
          })}
          options={slaOptions()}
          value={filters.sla}
        />
      </div>
      <div className="drq-filter-field">
        <span>{m.admin_privacy_date_range_label()}</span>
        <DatePicker.RangePicker
          aria-label={m.admin_privacy_date_range_label()}
          className="w-full"
          format="DD/MM/YYYY"
          onChange={(dates) => onPatch({
            created_from: dates?.[0]?.format('YYYY-MM-DD') || '',
            created_to: dates?.[1]?.format('YYYY-MM-DD') || '',
          })}
          placeholder={[m.admin_privacy_date_start(), m.admin_privacy_date_end()]}
          value={rangeValue}
        />
      </div>
      <div className="drq-filter-popover__footer">
        <Button
          size="small"
          onClick={() => onPatch({ sla: '', created_from: '', created_to: '' })}
        >
          {m.admin_privacy_advanced_reset()}
        </Button>
        <Button size="small" type="primary" onClick={onDone}>
          {m.admin_privacy_advanced_done()}
        </Button>
      </div>
    </div>
  )
}

/** Thanh công cụ lọc nhanh, tìm kiếm, sắp xếp, xuất CSV và lọc nâng cao. */
export default function DataRequestToolbar({
  filters,
  summary,
  rows,
  searchInput,
  onSearchChange,
  onPatch,
  onClear,
  onRefresh,
  refreshing,
}) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const isCompact = !Grid.useBreakpoint().md
  const quickValue = activeQuickChipKey(filters)
  const advancedCount = [
    filters.sla,
    filters.createdFrom || filters.createdTo,
  ].filter(Boolean).length
  const showClear = hasNonDefaultFilters(filters)

  const quickItems = [
    {
      value: 'due_soon',
      label: m.admin_privacy_chip_due_soon(),
      tone: 'amber',
      hint: m.admin_privacy_chip_due_soon_hint(),
      count: summary?.due_soon,
    },
    {
      value: 'export_active',
      label: m.admin_privacy_chip_export_active(),
      tone: 'emerald',
      hint: m.admin_privacy_chip_export_active_hint(),
      count: summary?.export_active,
    },
    {
      value: 'cancelled',
      label: m.admin_privacy_chip_cancelled(),
      tone: 'slate',
      hint: m.admin_privacy_chip_cancelled_hint(),
      count: summary?.cancelled,
    },
  ]

  function handleQuickChange(nextValue) {
    if (!nextValue) {
      onPatch({ status: 'pending', sla: '', export_active: '' })
      return
    }
    if (nextValue === 'due_soon') {
      onPatch({ status: 'pending', sla: 'due_soon', export_active: '' })
      return
    }
    if (nextValue === 'export_active') {
      onPatch({ status: 'completed', kind: '', sla: '', export_active: 'true' })
      return
    }
    if (nextValue === 'cancelled') {
      onPatch({ status: 'cancelled', sla: '', export_active: '' })
    }
  }

  const appliedChips = [
    filters.sla && {
      key: 'sla',
      label: m.admin_privacy_sla_filter_label(),
      value: slaLabel(filters.sla),
      onRemove: () => onPatch({ sla: '' }),
    },
    (filters.createdFrom || filters.createdTo) && {
      key: 'created_range',
      label: m.admin_privacy_date_range_label(),
      value: formatRangeChip(filters.createdFrom, filters.createdTo),
      onRemove: () => onPatch({ created_from: '', created_to: '' }),
    },
    filters.exportActive && {
      key: 'export_active',
      label: m.admin_privacy_chip_export_active(),
      value: m.admin_privacy_kind_export(),
      onRemove: () => onPatch({ export_active: '' }),
    },
  ].filter(Boolean)

  const advancedNode = (
    <AdvancedFilterContent
      filters={filters}
      onDone={() => setAdvancedOpen(false)}
      onPatch={onPatch}
    />
  )

  const advancedButton = (
    <button
      type="button"
      className="wt-btn drq-advanced-btn"
      onClick={isCompact ? () => setAdvancedOpen(true) : undefined}
    >
      <FilterOutlined aria-hidden />
      <span>{m.admin_privacy_advanced()}</span>
    </button>
  )

  return (
    <>
      <div className="wt-toolbar">
        <WorkspaceQuickFilters
          ariaLabel={m.admin_privacy_quick_aria()}
          clearLabel={m.admin_privacy_clear_filters()}
          items={quickItems}
          label={m.admin_privacy_quick_label()}
          onChange={handleQuickChange}
          onClear={showClear ? onClear : undefined}
          value={quickValue}
        />

        <div className="wt-filters">
          <Select
            aria-label={m.admin_privacy_filter_status()}
            onChange={(value) => onPatch({
              status: value,
              ...(value !== 'pending' && { sla: '' }),
              ...(value !== 'completed' && { export_active: '' }),
            })}
            options={statusOptions()}
            value={filters.status}
          />
          <Select
            aria-label={m.admin_privacy_filter_kind()}
            onChange={(value) => onPatch({ kind: value, ...(value === 'erasure' && { export_active: '' }) })}
            options={kindOptions()}
            value={filters.kind}
          />
          <Select
            aria-label={m.admin_privacy_filter_role()}
            onChange={(value) => onPatch({ role: value })}
            options={roleOptions()}
            value={filters.role}
          />
          <Select
            aria-label={m.admin_privacy_sort_aria()}
            onChange={(value) => onPatch({ ordering: value })}
            options={orderingOptions()}
            placeholder={m.admin_privacy_sort_placeholder()}
            value={orderingOptions().some((item) => item.value === filters.ordering) ? filters.ordering : undefined}
          />
          <Input
            allowClear
            aria-label={m.admin_privacy_search_aria()}
            className="wt-filters__search"
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={m.admin_privacy_search_placeholder()}
            prefix={<SearchOutlined aria-hidden className="text-slate-400" />}
            type="search"
            value={searchInput}
          />
          <div className="wt-filters__extra">
            <Badge count={advancedCount} size="small">
              {isCompact ? advancedButton : (
                <Popover
                  content={advancedNode}
                  onOpenChange={setAdvancedOpen}
                  open={advancedOpen}
                  placement="bottomRight"
                  title={m.admin_privacy_advanced_title()}
                  trigger="click"
                >
                  {advancedButton}
                </Popover>
              )}
            </Badge>
            <AdminDataActions
              columns={[
                { key: 'public_id', label: m.admin_privacy_csv_id() },
                { label: m.admin_privacy_csv_account_id(), value: (row) => row.account.public_id },
                { label: m.admin_privacy_csv_email(), value: (row) => row.account.email },
                { label: m.admin_privacy_csv_name(), value: (row) => row.account.full_name },
                {
                  label: m.admin_privacy_csv_role(),
                  value: (row) => (row.account.role === 'employer'
                    ? m.admin_privacy_role_employer()
                    : m.admin_privacy_role_candidate()),
                },
                { key: 'kind_label', label: m.admin_privacy_csv_kind() },
                { key: 'status_label', label: m.admin_privacy_csv_status() },
                { key: 'note', label: m.admin_privacy_csv_note() },
                { label: m.admin_privacy_csv_created(), value: (row) => formatDateTime(row.created_at) },
                { label: m.admin_privacy_csv_deadline(), value: (row) => formatDateTime(row.sla_deadline_at) },
                { key: 'handled_by_email', label: m.admin_privacy_csv_handled_by() },
                { label: m.admin_privacy_csv_handled_at(), value: (row) => formatDateTime(row.handled_at) },
                { key: 'resolution_note', label: m.admin_privacy_csv_resolution() },
              ]}
              exportLabel={m.admin_privacy_export_csv_label()}
              exportScopeLabel={m.admin_privacy_export_csv_scope({ count: rows.length, page: filters.page })}
              filename={`yeu-cau-du-lieu-ca-nhan-trang-${filters.page}`}
              iconOnly
              onRefresh={onRefresh}
              refreshing={refreshing}
              rows={rows}
            />
          </div>
        </div>
      </div>

      {isCompact && (
        <Drawer
          classNames={{ wrapper: 'drq-filter-drawer' }}
          onClose={() => setAdvancedOpen(false)}
          open={advancedOpen}
          placement="bottom"
          size="large"
          title={m.admin_privacy_advanced_title()}
        >
          {advancedNode}
        </Drawer>
      )}

      {appliedChips.length > 0 && (
        <div className="drq-applied">
          <span className="wt-toolbar__label">{m.admin_privacy_applied_filters()}</span>
          {appliedChips.map((chip) => (
            <Tag key={chip.key} className="drq-applied__chip" closable onClose={chip.onRemove}>
              <span>{chip.label}:</span> {chip.value}
            </Tag>
          ))}
        </div>
      )}
    </>
  )
}
