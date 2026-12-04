import { useQueryClient } from '@tanstack/react-query'
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, FileSpreadsheetIcon, ListIcon } from 'lucide-react'
import { Suspense, useState } from 'react'
import { interviewKeys, interviewModeLabel, interviewStatusTag } from '@/entities/messaging/interview'
import { ExportInterviewsDialog } from '@/features/employer/interview/export-interviews'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { Button, Combobox, DateRangePicker, IconButton, SearchInput, Segmented, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Toolbar } from '@/shared/ui/layout'
import { dayKey } from '../model/calendar-range'

// Khoảng tự chọn tối đa ~3 tháng: danh sách theo ngày dài hơn khó đọc và nặng.
const MAX_RANGE_DAYS = 91
const RANGE_OPTIONS = [
  { value: 'today', label: m.interview_range_today() },
  { value: 'week', label: m.interview_range_week() },
  { value: 'month', label: m.interview_range_month() },
  { value: 'next30', label: m.interview_range_next30() },
]
const STATUS_OPTIONS = [
  { value: '', label: m.interview_filter_status_all() },
  { value: 'awaiting', label: m.interview_status_awaiting() },
  { value: 'confirmed', label: m.interview_status_confirmed() },
  { value: 'reschedule_requested', label: m.interview_status_reschedule_requested() },
  { value: 'stopped', label: m.interview_filter_stopped() },
]

// Bản in: các buổi trong khoảng (hoặc lưới tháng) đang xem, đúng các cột của dòng lịch.
// Excel do server dựng (2 trang, người đánh giá, link chấm của người nhận).
const PRINT_COLUMNS = [
  { key: 'starts_at', label: m.interview_form_time() },
  { label: m.interview_form_duration(), value: (interview) => m.interview_duration({ minutes: interview.duration_minutes }) },
  { label: m.interview_csv_candidate(), value: (interview) => interview.candidate?.name },
  { label: m.interview_csv_job(), value: (interview) => interview.job?.title },
  { key: 'round_name', label: m.interview_form_round() },
  { label: m.interview_form_mode(), value: (interview) => interviewModeLabel(interview.mode) },
  { key: 'location', label: m.interview_form_location() },
  {
    label: m.interview_csv_people(),
    value: (interview) => [interview.organizer, ...(interview.interviewers || [])].filter(Boolean).map((person) => person.name),
  },
  { label: m.interview_filter_status(), value: (interview) => interviewStatusTag(interview.display_status).label },
]

/**
 * Hàng trên: kiểu xem và khoảng thời gian (danh sách) hoặc ‹ tháng › (lịch tháng); hàng dưới:
 * phạm vi công ty, người phỏng vấn, trạng thái và ô tìm (gõ tới đâu lọc tới đó).
 */
export default function InterviewToolbar({ calendar }) {
  const { view, range, filters, companyScope } = calendar
  // Chỉ ô tìm đi qua useListParams (ghi `q` sau khi ngừng gõ); các lọc khác do lịch tự quản.
  const { search, setSearch } = useListParams({ keys: ['q'] })
  const queryClient = useQueryClient()
  const monthTitle = new Intl.DateTimeFormat(getIntlLocale(), { month: 'long', year: 'numeric' }).format(calendar.month)
  const [exporting, setExporting] = useState(false)
  const shortDate = new Intl.DateTimeFormat(getIntlLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' })
  const period = dayKey(calendar.from) === dayKey(calendar.to)
    ? shortDate.format(calendar.from)
    : `${shortDate.format(calendar.from)} – ${shortDate.format(calendar.to)}`

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <Segmented
          aria-label={m.interview_view()}
          value={view}
          onChange={calendar.setView}
          options={[
            { value: 'list', icon: <ListIcon aria-hidden />, label: m.interview_view_list() },
            { value: 'month', icon: <CalendarIcon aria-hidden />, label: m.interview_view_month() },
          ]}
        />
        {view === 'list' ? (
          <>
            <div className="max-w-full overflow-x-auto">
              <Segmented
                aria-label={m.interview_range()}
                value={range === 'custom' ? null : range}
                onChange={(value) => calendar.setRange(value)}
                options={RANGE_OPTIONS}
              />
            </div>
            <div className="w-full sm:w-64">
              <DateRangePicker
                aria-label={m.interview_range_custom()}
                maxDays={MAX_RANGE_DAYS}
                value={range === 'custom' ? { from: dayKey(calendar.from), to: dayKey(calendar.to) } : undefined}
                placeholder={`${m.interview_range_from()} – ${m.interview_range_to()}`}
                onChange={({ from, to }) => calendar.setCustomRange(from, to)}
              />
            </div>
          </>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:flex-none">
            <IconButton label={m.interview_month_previous()} variant="secondary" onClick={() => calendar.shiftMonth(-1)}>
              <ChevronLeftIcon aria-hidden />
            </IconButton>
            <strong className="min-w-0 flex-1 text-center text-[15px] capitalize sm:min-w-40">{monthTitle}</strong>
            <IconButton label={m.interview_month_next()} variant="secondary" onClick={() => calendar.shiftMonth(1)}>
              <ChevronRightIcon aria-hidden />
            </IconButton>
            <Button onClick={() => calendar.setMonth(new Date())}>{m.interview_today()}</Button>
          </div>
        )}
      </div>
      <Toolbar
        start={(
          <SearchInput
            value={search}
            onChange={setSearch}
            aria-label={m.interview_search()}
            placeholder={m.interview_search_placeholder()}
          />
        )}
        end={(
          <div className="flex items-center gap-1.5">
            <Button size="sm" icon={<FileSpreadsheetIcon aria-hidden />} onClick={() => setExporting(true)}>{m.interview_export_open()}</Button>
            <DataActions
              rows={calendar.interviews}
              columns={PRINT_COLUMNS}
              title={`${m.interview_page_title()} · ${period}`}
              allowExport={false}
              onRefresh={() => queryClient.invalidateQueries({ queryKey: interviewKeys.all })}
              refreshing={calendar.listQuery.isFetching}
            />
            <Suspense fallback={null}>
              {exporting && (
                <ExportInterviewsDialog
                  params={calendar.queryParams}
                  periodLabel={period}
                  count={calendar.interviews.length}
                  onClose={() => setExporting(false)}
                />
              )}
            </Suspense>
          </div>
        )}
      >
        {companyScope && (
          <Segmented
            aria-label={m.interview_scope()}
            value={filters.scope === 'company' ? 'company' : 'mine'}
            onChange={(value) => calendar.setFilters({ scope: value === 'company' ? 'company' : '', member: '' })}
            options={[
              { value: 'mine', label: m.interview_scope_mine() },
              { value: 'company', label: m.interview_scope_company() },
            ]}
          />
        )}
        {companyScope && filters.scope === 'company' && (
          <div className="w-full sm:w-52">
            <Combobox
              aria-label={m.interview_member()}
              placeholder={m.interview_member_all()}
              value={filters.member}
              options={calendar.members.map((person) => ({ value: person.public_id, label: person.name }))}
              onChange={(value) => calendar.setFilters({ member: value })}
            />
          </div>
        )}
        <div className="w-full sm:w-48">
          <Select
            aria-label={m.interview_filter_status()}
            value={filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => calendar.setFilters({ status: value })}
          />
        </div>
      </Toolbar>
    </>
  )
}
