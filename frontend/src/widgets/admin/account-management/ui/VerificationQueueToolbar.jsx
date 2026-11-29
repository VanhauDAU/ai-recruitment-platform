import { FilterOutlined, SearchOutlined } from '@ant-design/icons'
import { Badge, Button, DatePicker, Drawer, Grid, Input, Popover, Select, Tag } from 'antd'
import { useState } from 'react'
import { verificationStatusMeta } from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { AdminDataActions } from '@/shared/ui/admin'
import WorkspaceQuickFilters from '@/shared/ui/workspace-list/WorkspaceQuickFilters'
import {
  activeVerificationQuickChip,
  formatVerificationRange,
  hasCustomVerificationFilters,
  optionLabel,
  verificationAgeOptions,
  verificationDocumentOptions,
  verificationOrderingOptions,
  verificationPhoneOptions,
  verificationStatusOptions,
} from '../model/verification-query'

function AdvancedFilterContent({ filters, onPatch, onDone }) {
  return (
    <div className="account-filter-popover vq-filter-popover">
      <section>
        <h4>{m.admin_verify_queue_advanced_title()}</h4>
        <div className="account-filter-grid">
          <div className="account-filter-field">
            <span>{m.admin_verify_queue_field_doc()}</span>
            <Select
              aria-label={m.admin_verify_queue_field_doc()}
              value={filters.document_type}
              options={verificationDocumentOptions()}
              onChange={(value) => onPatch({ document_type: value })}
            />
          </div>
          <div className="account-filter-field">
            <span>{m.admin_verify_queue_field_phone()}</span>
            <Select
              aria-label={m.admin_verify_queue_field_phone()}
              value={filters.phone_verified}
              options={verificationPhoneOptions()}
              onChange={(value) => onPatch({ phone_verified: value })}
            />
          </div>
          <div className="account-filter-field">
            <span>{m.admin_verify_queue_field_age()}</span>
            <Select
              aria-label={m.admin_verify_queue_field_age()}
              value={filters.age}
              options={verificationAgeOptions()}
              onChange={(value) => onPatch({ age: value })}
            />
          </div>
          <div className="account-filter-field">
            <span>{m.admin_verify_queue_field_range()}</span>
            <DatePicker.RangePicker
              aria-label={m.admin_verify_queue_field_range()}
              format="DD/MM/YYYY"
              value={filters.submitted_range}
              onChange={(value) => onPatch({ submitted_range: value || [] })}
              placeholder={[m.admin_verify_queue_date_start(), m.admin_verify_queue_date_end()]}
            />
          </div>
        </div>
      </section>
      <div className="account-filter-popover__footer">
        <span />
        <div>
          <Button
            size="small"
            onClick={() => onPatch({
              document_type: '',
              phone_verified: '',
              age: '',
              submitted_range: [],
            })}
          >
            {m.admin_verify_queue_advanced_reset()}
          </Button>
          <Button size="small" type="primary" onClick={onDone}>
            {m.admin_verify_queue_advanced_done()}
          </Button>
        </div>
      </div>
    </div>
  )
}

/** Thanh công cụ lọc nhanh, trạng thái, sắp xếp, tìm kiếm, bộ lọc nâng cao và xuất CSV. */
export default function VerificationQueueToolbar({
  filters,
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

  const quickItems = [
    { value: 'over_72h', label: m.admin_verify_queue_chip_over_72h(), tone: 'red' },
    { value: '24_72h', label: m.admin_verify_queue_chip_24_72h(), tone: 'amber' },
    { value: 'under_24h', label: m.admin_verify_queue_chip_under_24h(), tone: 'sky' },
    { value: 'unverified_phone', label: m.admin_verify_queue_chip_no_phone(), tone: 'orange' },
  ]
  const quickValue = activeVerificationQuickChip(filters)
  const orderingOptions = verificationOrderingOptions()

  const handleQuickChange = (nextValue) => {
    if (!nextValue) {
      if (filters.age) onPatch({ age: '' })
      else if (filters.phone_verified === 'false') onPatch({ phone_verified: '' })
      return
    }
    if (nextValue === 'unverified_phone') {
      onPatch({ phone_verified: 'false', age: '' })
      return
    }
    onPatch({ age: nextValue, phone_verified: '' })
  }

  const advancedCount = [
    filters.document_type,
    filters.phone_verified,
    filters.age,
    filters.submitted_range?.length === 2 ? 'range' : '',
  ].filter(Boolean).length

  const appliedChips = [
    filters.company.trim() && {
      key: 'company',
      label: m.admin_verify_queue_chip_company(),
      value: filters.company.trim(),
      onRemove: () => onPatch({ company: '' }),
    },
    filters.document_type && {
      key: 'document_type',
      label: m.admin_verify_queue_chip_doc(),
      value: optionLabel(verificationDocumentOptions(), filters.document_type),
      onRemove: () => onPatch({ document_type: '' }),
    },
    filters.phone_verified && {
      key: 'phone_verified',
      label: m.admin_verify_queue_chip_phone(),
      value: optionLabel(verificationPhoneOptions(), filters.phone_verified),
      onRemove: () => onPatch({ phone_verified: '' }),
    },
    filters.age && {
      key: 'age',
      label: m.admin_verify_queue_chip_age(),
      value: optionLabel(verificationAgeOptions(), filters.age),
      onRemove: () => onPatch({ age: '' }),
    },
    filters.submitted_range?.length === 2 && {
      key: 'submitted_range',
      label: m.admin_verify_queue_chip_date(),
      value: formatVerificationRange(filters.submitted_range),
      onRemove: () => onPatch({ submitted_range: [] }),
    },
  ].filter(Boolean)

  const advancedNode = (
    <AdvancedFilterContent
      filters={filters}
      onPatch={onPatch}
      onDone={() => setAdvancedOpen(false)}
    />
  )

  const advancedButton = (
    <button
      type="button"
      className="wt-btn vq-advanced-btn"
      onClick={isCompact ? () => setAdvancedOpen(true) : undefined}
    >
      <FilterOutlined aria-hidden />
      <span>{m.admin_verify_queue_advanced()}</span>
    </button>
  )

  return (
    <>
      <div className="wt-toolbar">
        <WorkspaceQuickFilters
          label={m.admin_verify_queue_quick_label()}
          ariaLabel={m.admin_verify_queue_quick_aria()}
          items={quickItems}
          value={quickValue}
          onChange={handleQuickChange}
          clearLabel={m.admin_verify_queue_clear_filters()}
          onClear={hasCustomVerificationFilters(filters) ? onClear : undefined}
        />

        <div className="wt-filters">
          <Select
            aria-label={m.admin_verify_queue_status_aria()}
            value={filters.status}
            options={verificationStatusOptions()}
            onChange={(value) => onPatch({ status: value })}
          />
          <Select
            aria-label={m.admin_verify_queue_sort_aria()}
            value={orderingOptions.some((item) => item.value === filters.ordering)
              ? filters.ordering
              : undefined}
            placeholder={m.admin_verify_queue_sort_placeholder()}
            options={orderingOptions}
            onChange={(value) => onPatch({ ordering: value })}
          />
          <Input
            allowClear
            type="search"
            className="wt-filters__search"
            aria-label={m.admin_verify_queue_search_aria()}
            prefix={<SearchOutlined className="text-slate-400" aria-hidden />}
            placeholder={m.admin_verify_queue_search_placeholder()}
            value={searchInput}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          <div className="wt-filters__extra">
            <Badge count={advancedCount} size="small">
              {isCompact ? advancedButton : (
                <Popover
                  trigger="click"
                  placement="bottomRight"
                  open={advancedOpen}
                  onOpenChange={setAdvancedOpen}
                  content={advancedNode}
                  title={m.admin_verify_queue_advanced_title()}
                >
                  {advancedButton}
                </Popover>
              )}
            </Badge>
            <AdminDataActions
              iconOnly
              rows={rows}
              filename={`xac-thuc-ntd-trang-${filters.page}`}
              exportLabel={m.admin_verify_queue_export_label()}
              exportScopeLabel={m.admin_verify_queue_export_scope({ count: rows.length, page: filters.page })}
              onRefresh={onRefresh}
              refreshing={refreshing}
              columns={[
                { key: 'public_id', label: m.admin_verify_queue_csv_id() },
                { key: 'full_name', label: m.admin_verify_queue_csv_name() },
                { key: 'email', label: 'Email' },
                { label: m.admin_verify_queue_csv_company(), value: (row) => row.company?.name || '' },
                { label: m.admin_verify_queue_csv_tax(), value: (row) => row.company?.tax_code || '' },
                { label: m.admin_verify_queue_csv_status(), value: (row) => verificationStatusMeta(row.status).label },
                { key: 'pending_document_count', label: m.admin_verify_queue_csv_pending_docs() },
                { label: m.admin_verify_queue_csv_missing(), value: (row) => row.missing_steps?.length || 0 },
                {
                  label: m.admin_verify_queue_csv_phone(),
                  value: (row) => (row.phone_verified
                    ? m.admin_verify_queue_csv_verified()
                    : m.admin_verify_queue_csv_unverified()),
                },
                { label: m.admin_verify_queue_csv_submitted(), value: (row) => formatDateTime(row.submitted_at) },
              ]}
            />
          </div>
        </div>
      </div>

      {isCompact && (
        <Drawer
          title={m.admin_verify_queue_advanced_title()}
          placement="bottom"
          size="large"
          open={advancedOpen}
          onClose={() => setAdvancedOpen(false)}
          classNames={{ wrapper: 'account-filter-drawer' }}
        >
          {advancedNode}
        </Drawer>
      )}

      {appliedChips.length > 0 && (
        <div className="aml-applied">
          <span className="wt-toolbar__label">{m.admin_verify_queue_applied()}</span>
          {appliedChips.map((chip) => (
            <Tag
              key={chip.key}
              closable
              className="aml-applied__chip"
              onClose={chip.onRemove}
            >
              <span>{chip.label}:</span> {chip.value}
            </Tag>
          ))}
        </div>
      )}
    </>
  )
}
