import { CalendarOutlined, LeftOutlined, PlusOutlined, RightOutlined, SearchOutlined, UnorderedListOutlined } from '@ant-design/icons'
import { Button, DatePicker, Input, Segmented, Select } from 'antd'
import { getIntlLocale, m } from '@/shared/config/i18n'
import dayjs from '@/shared/lib/dayjs'
import { dayKey } from '../model/calendar-range'

const RANGE_OPTIONS = [
  { value: 'today', label: m.interview_range_today() },
  { value: 'week', label: m.interview_range_week() },
  { value: 'month', label: m.interview_range_month() },
  { value: 'next30', label: m.interview_range_next30() },
]
const STATUS_OPTIONS = [
  { value: 'awaiting', label: m.interview_status_awaiting() },
  { value: 'confirmed', label: m.interview_status_confirmed() },
  { value: 'reschedule_requested', label: m.interview_status_reschedule_requested() },
  { value: 'stopped', label: m.interview_filter_stopped() },
]

/**
 * Same frame as the applications toolbar: view and period on the left, filters and
 * "Đặt lịch phỏng vấn" on the right. The month view swaps the period for ‹ month ›.
 */
export default function InterviewToolbar({ calendar, onSchedule }) {
  const { view, range, filters, companyScope } = calendar
  const monthTitle = new Intl.DateTimeFormat(getIntlLocale(), { month: 'long', year: 'numeric' }).format(calendar.month)

  return (
    <div className="wt-toolbar ic-toolbar">
      <div className="ic-toolbar__period">
        <Segmented
          aria-label={m.interview_view()}
          value={view}
          onChange={calendar.setView}
          options={[
            { value: 'list', icon: <UnorderedListOutlined aria-hidden />, label: m.interview_view_list() },
            { value: 'month', icon: <CalendarOutlined aria-hidden />, label: m.interview_view_month() },
          ]}
        />
        {view === 'list' ? (
          <>
            <Segmented
              aria-label={m.interview_range()}
              value={range === 'custom' ? null : range}
              onChange={(value) => calendar.setRange(value)}
              options={RANGE_OPTIONS}
              className="ic-toolbar__ranges"
            />
            <DatePicker.RangePicker
              aria-label={m.interview_range_custom()}
              format="DD/MM/YYYY"
              allowClear={false}
              value={range === 'custom' ? [dayjs(calendar.from), dayjs(calendar.to)] : null}
              placeholder={[m.interview_range_from(), m.interview_range_to()]}
              maxDate={dayjs(calendar.from).add(91, 'day')}
              onChange={(values) => values && calendar.setCustomRange(dayKey(values[0].toDate()), dayKey(values[1].toDate()))}
              className="ic-toolbar__dates"
            />
          </>
        ) : (
          <div className="ic-month-nav">
            <Button icon={<LeftOutlined />} aria-label={m.interview_month_previous()} onClick={() => calendar.shiftMonth(-1)} />
            <strong className="ic-month-nav__title">{monthTitle}</strong>
            <Button icon={<RightOutlined />} aria-label={m.interview_month_next()} onClick={() => calendar.shiftMonth(1)} />
            <Button onClick={() => calendar.setMonth(new Date())}>{m.interview_today()}</Button>
          </div>
        )}
      </div>
      <div className="wt-filters ic-toolbar__filters">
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
          <Select
            size="large"
            allowClear
            showSearch={{ optionFilterProp: 'label' }}
            aria-label={m.interview_member()}
            placeholder={m.interview_member_all()}
            value={filters.member || undefined}
            popupMatchSelectWidth={false}
            options={calendar.members.map((person) => ({ value: person.public_id, label: person.name }))}
            onChange={(value) => calendar.setFilters({ member: value || '' })}
          />
        )}
        <Select
          size="large"
          allowClear
          aria-label={m.interview_filter_status()}
          placeholder={m.interview_filter_status_all()}
          value={filters.status || undefined}
          popupMatchSelectWidth={false}
          options={STATUS_OPTIONS}
          onChange={(value) => calendar.setFilters({ status: value || '' })}
        />
        <Input
          key={filters.q}
          size="large"
          allowClear
          type="search"
          className="wt-filters__search"
          aria-label={m.interview_search()}
          prefix={<SearchOutlined className="text-slate-400" aria-hidden />}
          placeholder={m.interview_search_placeholder()}
          defaultValue={filters.q}
          onChange={(event) => {
            if (!event.target.value && filters.q) calendar.setFilters({ q: '' })
          }}
          onPressEnter={(event) => calendar.setFilters({ q: event.currentTarget.value.trim() })}
        />
        {onSchedule && (
          <div className="wt-filters__extra">
            <Button type="primary" size="large" icon={<PlusOutlined />} onClick={onSchedule}>{m.interview_schedule()}</Button>
          </div>
        )}
      </div>
    </div>
  )
}
