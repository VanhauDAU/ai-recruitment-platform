import { DateRangePicker, Field, Input, Select } from '@/shared/ui/core'
import {
  BOOLEAN_OPTIONS,
  COMPANY_STATE_OPTIONS,
  VERIFICATION_OPTIONS,
} from '../model/account-filter-options'

function RangeField({ label, from, to, filters, onPatch }) {
  return (
    <Field label={label}>
      <DateRangePicker
        value={filters[from] ? { from: filters[from], to: filters[to] } : undefined}
        onChange={(range) => onPatch({ [from]: range.from, [to]: range.to || range.from })}
      />
    </Field>
  )
}

/** Các ô của bộ lọc nâng cao; mỗi thay đổi ghi thẳng lên URL. */
export default function AccountAdvancedFilters({ filters, recruiterOnly = false, onPatch }) {
  return (
    <>
      <Field label="Xác minh email">
        <Select value={filters.email_verified} options={BOOLEAN_OPTIONS} onChange={(value) => onPatch({ email_verified: value })} />
      </Field>
      <Field label="Có phiên hoạt động" description="Tài khoản đang đăng nhập trên ít nhất một thiết bị">
        <Select value={filters.has_active_session} options={BOOLEAN_OPTIONS} onChange={(value) => onPatch({ has_active_session: value })} />
      </Field>
      {recruiterOnly && (
        <>
          <Field label="Mã công ty">
            <Input
              placeholder="Ví dụ: co_..."
              value={filters.company}
              onChange={(event) => onPatch({ company: event.target.value })}
              onClear={() => onPatch({ company: '' })}
            />
          </Field>
          <Field label="Liên kết công ty">
            <Select value={filters.company_state} options={COMPANY_STATE_OPTIONS} onChange={(value) => onPatch({ company_state: value })} />
          </Field>
          <Field label="Xác thực đại diện">
            <Select value={filters.verification_status} options={VERIFICATION_OPTIONS} onChange={(value) => onPatch({ verification_status: value })} />
          </Field>
        </>
      )}
      <RangeField label="Ngày tạo tài khoản" from="created_from" to="created_to" filters={filters} onPatch={onPatch} />
      <RangeField label="Lần đăng nhập gần nhất" from="last_login_from" to="last_login_to" filters={filters} onPatch={onPatch} />
    </>
  )
}
