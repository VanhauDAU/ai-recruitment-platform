import { verificationStatusMeta } from '@/entities/company/admin-employer-verification'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { Button, DateRangePicker, Field, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import {
  activeVerificationQuickChip,
  formatVerificationRange,
  hasCustomVerificationFilters,
  optionLabel,
  verificationAgeOptions,
  verificationDocumentOptions,
  verificationPhoneOptions,
  verificationStatusOptions,
} from '../model/verification-query'
import FilterPopover, { AppliedFilters } from './FilterPopover'

const QUICK_ITEMS = () => [
  { value: 'over_72h', label: m.admin_verify_queue_chip_over_72h() },
  { value: '24_72h', label: m.admin_verify_queue_chip_24_72h() },
  { value: 'under_24h', label: m.admin_verify_queue_chip_under_24h() },
  { value: 'unverified_phone', label: m.admin_verify_queue_chip_no_phone() },
]
const CLEARED_ADVANCED = { document_type: '', phone_verified: '', age: '', submitted_from: '', submitted_to: '' }
const EXPORT_COLUMNS = () => [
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
    value: (row) => (row.phone_verified ? m.admin_verify_queue_csv_verified() : m.admin_verify_queue_csv_unverified()),
  },
  { label: m.admin_verify_queue_csv_submitted(), value: (row) => formatDateTime(row.submitted_at) },
]

function SelectField({ label, value, options, onChange }) {
  return (
    <Field label={label}>
      <Select value={value} options={options} onChange={onChange} />
    </Field>
  )
}

/** Tìm kiếm, trạng thái, bộ lọc nâng cao, lọc nhanh theo thời gian chờ và xuất Excel của hàng chờ. */
export default function VerificationQueueToolbar({ filters, rows, searchInput, onSearchChange, onPatch, onClear, onRefresh, refreshing }) {
  const advancedCount = [filters.document_type, filters.phone_verified, filters.age, filters.submitted_from].filter(Boolean).length
  const chip = (key, label, value, cleared = { [key]: '' }) => value && { key, label, value, onRemove: () => onPatch(cleared) }
  const appliedChips = [
    chip('company', m.admin_verify_queue_chip_company(), filters.company.trim()),
    chip('document_type', m.admin_verify_queue_chip_doc(), filters.document_type && optionLabel(verificationDocumentOptions(), filters.document_type)),
    chip('phone_verified', m.admin_verify_queue_chip_phone(), filters.phone_verified && optionLabel(verificationPhoneOptions(), filters.phone_verified)),
    chip('age', m.admin_verify_queue_chip_age(), filters.age && optionLabel(verificationAgeOptions(), filters.age)),
    chip('submitted', m.admin_verify_queue_chip_date(), formatVerificationRange(filters), { submitted_from: '', submitted_to: '' }),
  ].filter(Boolean)

  const selectQuick = (value) => {
    if (!value) onPatch(filters.age ? { age: '' } : { phone_verified: '' })
    else if (value === 'unverified_phone') onPatch({ phone_verified: 'false', age: '' })
    else onPatch({ age: value, phone_verified: '' })
  }

  return (
    <>
      <Toolbar
        start={(
          <SearchInput
            aria-label={m.admin_verify_queue_search_aria()}
            placeholder={m.admin_verify_queue_search_placeholder()}
            value={searchInput}
            onChange={onSearchChange}
          />
        )}
        end={(
          <>
            {hasCustomVerificationFilters(filters) && <Button variant="ghost" onClick={onClear}>{m.admin_verify_queue_clear_filters()}</Button>}
            <DataActions
              rows={rows}
              columns={EXPORT_COLUMNS()}
              filename={`xac-thuc-ntd-trang-${filters.page}`}
              exportLabel={m.admin_verify_queue_export_scope({ count: rows.length, page: filters.page })}
              onRefresh={onRefresh}
              refreshing={refreshing}
            />
          </>
        )}
      >
        <div className="w-full sm:w-48">
          <Select
            aria-label={m.admin_verify_queue_status_aria()}
            value={filters.status}
            options={verificationStatusOptions()}
            onChange={(status) => onPatch({ status })}
          />
        </div>
        <FilterPopover
          label={m.admin_verify_queue_advanced()}
          title={m.admin_verify_queue_advanced_title()}
          count={advancedCount}
          resetLabel={m.admin_verify_queue_advanced_reset()}
          doneLabel={m.admin_verify_queue_advanced_done()}
          onReset={() => onPatch(CLEARED_ADVANCED)}
        >
          <SelectField label={m.admin_verify_queue_field_doc()} value={filters.document_type} options={verificationDocumentOptions()} onChange={(value) => onPatch({ document_type: value })} />
          <SelectField label={m.admin_verify_queue_field_phone()} value={filters.phone_verified} options={verificationPhoneOptions()} onChange={(value) => onPatch({ phone_verified: value })} />
          <SelectField label={m.admin_verify_queue_field_age()} value={filters.age} options={verificationAgeOptions()} onChange={(value) => onPatch({ age: value })} />
          <Field label={m.admin_verify_queue_field_range()}>
            <DateRangePicker
              value={filters.submitted_from ? { from: filters.submitted_from, to: filters.submitted_to } : undefined}
              onChange={(range) => onPatch({ submitted_from: range.from, submitted_to: range.to || range.from })}
            />
          </Field>
        </FilterPopover>
      </Toolbar>
      <FilterChips
        className="border-b border-line px-3 py-2"
        label={m.admin_verify_queue_quick_label()}
        ariaLabel={m.admin_verify_queue_quick_aria()}
        items={QUICK_ITEMS()}
        value={activeVerificationQuickChip(filters)}
        onChange={selectQuick}
      />
      <AppliedFilters label={m.admin_verify_queue_applied()} chips={appliedChips} />
    </>
  )
}
