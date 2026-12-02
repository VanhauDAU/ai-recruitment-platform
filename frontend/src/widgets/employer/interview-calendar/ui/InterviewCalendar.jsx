import { CalendarOutlined, ClockCircleOutlined, FieldTimeOutlined, HourglassOutlined } from '@ant-design/icons'
import { Alert, Button } from 'antd'
import { lazy, Suspense, useState } from 'react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import WorkspaceStatusTiles from '@/shared/ui/workspace-list/WorkspaceStatusTiles'
import InterviewList from './InterviewList'
import InterviewMonth from './InterviewMonth'
import InterviewToolbar from './InterviewToolbar'
import '@/shared/ui/workspace-list/workspace-list.css'
import '@/shared/ui/workspace-list/workspace-table.css'
import './interview-calendar.css'

const InterviewQuickView = lazy(() => import('./InterviewQuickView'))
const SchedulePicker = lazy(() => import('./SchedulePicker'))

const TILES = [
  { key: 'today', label: m.interview_tile_today(), icon: <ClockCircleOutlined />, count: 'today' },
  { key: 'week', label: m.interview_tile_week(), icon: <FieldTimeOutlined />, count: 'this_week' },
  { key: 'month', label: m.interview_tile_month(), icon: <CalendarOutlined />, count: 'this_month' },
  { key: 'awaiting', label: m.interview_tile_awaiting(), icon: <HourglassOutlined />, count: 'awaiting' },
]

/**
 * Lịch phỏng vấn của NTD: ô số liệu (bấm để lọc), thanh công cụ, danh sách theo ngày hoặc
 * lịch tháng. Bấm một buổi: người tổ chức mở drawer hồ sơ (`onOpenApplication`, do trang
 * ghép); đồng nghiệp/owner xem bản chỉ đọc. `onSchedule(application)` mở form đặt lịch.
 */
export default function InterviewCalendar({ calendar, onOpenApplication, onSchedule }) {
  const [picking, setPicking] = useState(false)
  const [quick, setQuick] = useState(null)
  const { summary, view, filters, listQuery } = calendar
  // Ô "Chờ xác nhận" là bộ lọc trạng thái; ba ô còn lại là khoảng thời gian của danh sách.
  const tile = filters.status === 'awaiting' ? 'awaiting' : view === 'list' && calendar.range
  const quickInterview = quick || (calendar.focus && calendar.focus.access !== 'organizer' ? calendar.focus : null)

  function open(interview) {
    if (interview.access === 'organizer' && interview.application_public_id) onOpenApplication(interview)
    else setQuick(interview)
  }
  function closeQuick() {
    setQuick(null)
    if (calendar.focus) calendar.clearFocus()
  }

  const empty = (
    <div className="ic-empty">
      <CalendarOutlined aria-hidden />
      <strong>{calendar.hasFilters ? m.interview_empty_filtered() : m.interview_empty_range()}</strong>
      <p>{m.interview_empty_hint()}</p>
      {calendar.hasFilters
        ? <Button onClick={calendar.clearFilters}>{m.interview_clear_filters()}</Button>
        : onSchedule && <Button type="primary" onClick={() => setPicking(true)}>{m.interview_schedule()}</Button>}
    </div>
  )

  return (
    <section className="wt-page ic-page">
      <WorkspaceStatusTiles
        ariaLabel={m.interview_tiles()}
        value={tile}
        onChange={(value) => (value === 'awaiting'
          ? calendar.setFilters({ status: filters.status === 'awaiting' ? '' : 'awaiting' })
          : calendar.setRange(value, { view: '', status: filters.status === 'awaiting' ? '' : filters.status }))}
        items={TILES.map((item) => ({
          key: item.key,
          value: item.key,
          label: item.label,
          icon: item.icon,
          count: summary ? summary[item.count].toLocaleString(getIntlLocale()) : undefined,
        }))}
      />
      {summary?.reschedule_requested > 0 && filters.status !== 'reschedule_requested' && (
        <Alert
          type="warning"
          showIcon
          className="ic-alert"
          title={m.interview_reschedule_alert({ count: summary.reschedule_requested })}
          action={(
            <Button size="small" type="link" onClick={() => calendar.setFilters({ status: 'reschedule_requested' })}>
              {m.interview_reschedule_alert_action()}
            </Button>
          )}
        />
      )}
      <div className="wt-table ic-panel" data-testid="interview-calendar">
        <InterviewToolbar calendar={calendar} onSchedule={onSchedule ? () => setPicking(true) : undefined} />
        {listQuery.isError ? (
          <div className="p-3">
            <Alert
              showIcon
              type="error"
              title={m.interview_load_failed()}
              action={<Button size="small" danger onClick={() => listQuery.refetch()}>{m.interview_retry()}</Button>}
            />
          </div>
        ) : view === 'month' ? (
          <InterviewMonth calendar={calendar} onOpen={open} />
        ) : (
          <InterviewList
            interviews={calendar.interviews}
            loading={listQuery.isLoading}
            focusId={calendar.highlightId}
            todayKey={calendar.todayKey}
            tomorrowKey={calendar.tomorrowKey}
            onOpen={open}
            empty={empty}
          />
        )}
      </div>
      <Suspense fallback={null}>
        {quickInterview && <InterviewQuickView interview={quickInterview} onClose={closeQuick} />}
        {picking && (
          <SchedulePicker
            onClose={() => setPicking(false)}
            onPick={(application) => {
              setPicking(false)
              onSchedule(application)
            }}
          />
        )}
      </Suspense>
    </section>
  )
}
