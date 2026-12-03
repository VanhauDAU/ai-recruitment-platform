import { m } from '@/shared/config/i18n'
import { Button, SearchInput, Select } from '@/shared/ui/core'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import {
  advancedCount,
  BOOLEAN_OPTIONS,
  clearedAdvanced,
  labelOf,
  rangeText,
  STATUS_OPTIONS,
  VERIFICATION_OPTIONS,
} from '../model/account-filter-options'
import AccountAdvancedFilters from './AccountAdvancedFilters'
import FilterPopover, { AppliedFilters } from './FilterPopover'

/** Tìm kiếm, trạng thái, bộ lọc nâng cao, lọc nhanh và chip các điều kiện đang áp dụng; `dataActions` ở cuối hàng. */
export default function AccountListToolbar({ list, recruiterOnly = false, quickItems, quickValue, onQuick, dataActions }) {
  const { filters } = list
  const count = advancedCount(filters, recruiterOnly)
  const chips = [
    ['email_verified', 'Xác minh email', labelOf(BOOLEAN_OPTIONS, filters.email_verified)],
    ['has_active_session', 'Phiên hoạt động', labelOf(BOOLEAN_OPTIONS, filters.has_active_session)],
    ...(recruiterOnly ? [
      ['company', 'Mã công ty', filters.company.trim()],
      ['company_state', 'Liên kết công ty', { linked: 'Đã liên kết', missing: 'Chưa liên kết' }[filters.company_state]],
      ['verification_status', 'Xác thực NTD', labelOf(VERIFICATION_OPTIONS, filters.verification_status)],
    ] : []),
    [['created_from', 'created_to'], 'Ngày tạo', rangeText(filters.created_from, filters.created_to)],
    [['last_login_from', 'last_login_to'], 'Đăng nhập', rangeText(filters.last_login_from, filters.last_login_to)],
  ]
    .filter(([, , value]) => Boolean(value))
    .map(([keys, label, value]) => ({
      key: String(keys),
      label,
      value,
      onRemove: () => list.set(Object.fromEntries([keys].flat().map((key) => [key, '']))),
    }))

  return (
    <>
      <Toolbar
        start={(
          <SearchInput
            aria-label={m.admin_account_list_search_aria()}
            placeholder={recruiterOnly
              ? 'Tìm tên, email, công ty, MST hoặc số điện thoại…'
              : 'Tìm theo tên, email hoặc mã tài khoản'}
            value={list.search}
            onChange={list.setSearch}
          />
        )}
        end={(
          <>
            {list.hasFilters && <Button variant="ghost" onClick={list.clear}>{m.admin_account_list_clear_filters()}</Button>}
            {dataActions}
          </>
        )}
      >
        <div className="w-full sm:w-44">
          <Select
            aria-label={m.admin_account_list_status_aria()}
            value={filters.status}
            options={STATUS_OPTIONS}
            onChange={(status) => list.set({ status })}
          />
        </div>
        <FilterPopover
          label={m.admin_account_list_advanced()}
          title={m.admin_account_list_advanced_title()}
          count={count}
          resetLabel={m.admin_verify_queue_advanced_reset()}
          doneLabel={m.admin_verify_queue_advanced_done()}
          onReset={() => list.set(clearedAdvanced())}
        >
          <AccountAdvancedFilters filters={filters} recruiterOnly={recruiterOnly} onPatch={list.set} />
        </FilterPopover>
      </Toolbar>
      <FilterChips
        className="border-b border-line px-3 py-2"
        label={m.admin_account_list_quick_label()}
        ariaLabel={m.admin_account_list_quick_aria()}
        items={quickItems}
        value={quickValue}
        onChange={onQuick}
      />
      <AppliedFilters label={m.admin_account_list_applied()} chips={chips} />
    </>
  )
}
