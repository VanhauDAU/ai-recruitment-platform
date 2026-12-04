import { CalendarClockIcon, CalendarIcon, ClockIcon, HourglassIcon, PlusIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { getIntlLocale, m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { Alert, Button, EmptyState, QueryState, SkeletonText } from '@/shared/ui/core'
import { Page, PageHeader, Panel, StatTiles } from '@/shared/ui/layout'
import InterviewList from './InterviewList'
import InterviewMonth from './InterviewMonth'
import InterviewToolbar from './InterviewToolbar'
import './interview-calendar.css'

const InterviewQuickView = lazy(() => import('./InterviewQuickView'))
const SchedulePicker = lazy(() => import('./SchedulePicker'))

const TILES = [
  { key: 'today', label: m.interview_tile_today(), icon: <ClockIcon aria-hidden />, count: 'today' },
  { key: 'week', label: m.interview_tile_week(), icon: <CalendarClockIcon aria-hidden />, count: 'this_week' },
  { key: 'month', label: m.interview_tile_month(), icon: <CalendarIcon aria-hidden />, count: 'this_month' },
  { key: 'awaiting', label: m.interview_tile_awaiting(), icon: <HourglassIcon aria-hidden />, count: 'awaiting' },
]

/**
 * Lịch phỏng vấn của NTD: ô số liệu (bấm để lọc), thanh công cụ, danh sách theo ngày hoặc
 * lịch tháng. Bấm một buổi: người tổ chức mở Sheet hồ sơ (`onOpenApplication`, do trang
 * ghép); đồng nghiệp/owner xem bản chỉ đọc, người PV/người chấm kèm CV (`renderCv`, do
 * trang ghép). `onSchedule(application, { initialDate })` mở form đặt lịch cho một hồ sơ,
 * `onScheduleMany(applications, { initialDate })` cho nhiều hồ sơ; bấm một ngày trên lịch
 * tháng rồi "Đặt lịch ngày này" chọn hồ sơ và mở form với ngày đó.
 */
export default function InterviewCalendar({ calendar, onOpenApplication, onSchedule, onScheduleMany, renderCv }) {
  // `null` đóng; `{ date: '' }` đặt lịch bất kỳ; `{ date: 'YYYY-MM-DD' }` theo ngày trên lịch tháng.
  const [picking, setPicking] = useState(null)
  const [quick, setQuick] = useState(null)
  const { summary, view, filters, listQuery } = calendar
  // Ô "Chờ xác nhận" là bộ lọc trạng thái; ba ô còn lại là khoảng thời gian của danh sách.
  const tile = filters.status === 'awaiting' ? 'awaiting' : view === 'list' ? calendar.range : ''
  // Bản mới nhất của buổi đang xem nhanh (sau Kết thúc/Đánh giá, thao tác đổi theo server).
  const focus = calendar.focus && calendar.focus.access !== 'organizer' ? calendar.focus : null
  const quickInterview = quick
    ? [focus, ...calendar.interviews].find((item) => item?.public_id === quick.public_id) || quick
    : focus

  function open(interview) {
    if (interview.access === 'organizer' && interview.application_public_id) onOpenApplication(interview)
    else setQuick(interview)
  }
  function closeQuick() {
    setQuick(null)
    if (calendar.focus) calendar.clearFocus()
  }

  const empty = (
    <EmptyState
      icon={<CalendarIcon />}
      title={calendar.hasFilters ? m.interview_empty_filtered() : m.interview_empty_range()}
      description={m.interview_empty_hint()}
      action={calendar.hasFilters
        ? <Button onClick={calendar.clearFilters}>{m.interview_clear_filters()}</Button>
        : onSchedule && <Button variant="primary" onClick={() => setPicking({ date: '' })}>{m.interview_schedule()}</Button>}
    />
  )

  return (
    <Page width="wide">
      <PageHeader
        title={m.interview_page_title()}
        help={[m.employer_page_help_interviews_1(), m.employer_page_help_interviews_2(), m.employer_page_help_interviews_3()]}
        actions={onSchedule && (
          <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => setPicking({ date: '' })}>{m.interview_schedule()}</Button>
        )}
      />
      <StatTiles
        ariaLabel={m.interview_tiles()}
        value={tile}
        onChange={(value) => (value === 'awaiting' || (!value && tile === 'awaiting')
          ? calendar.setFilters({ status: filters.status === 'awaiting' ? '' : 'awaiting' })
          : calendar.setRange(value || 'next30', { view: '', status: filters.status === 'awaiting' ? '' : filters.status }))}
        items={TILES.map((item) => ({
          key: item.key,
          value: item.key,
          label: item.label,
          icon: item.icon,
          count: summary ? formatNumber(summary[item.count]) : undefined,
        }))}
      />
      {summary?.reschedule_requested > 0 && filters.status !== 'reschedule_requested' && (
        <Alert
          tone="warning"
          title={m.interview_reschedule_alert({ count: summary.reschedule_requested })}
          action={(
            <Button size="sm" variant="ghost" onClick={() => calendar.setFilters({ status: 'reschedule_requested' })}>
              {m.interview_reschedule_alert_action()}
            </Button>
          )}
        />
      )}
      <div data-testid="interview-calendar">
        <Panel flush>
          <InterviewToolbar calendar={calendar} />
          <div className="[&>.ds-alert]:m-3">
            {view === 'month' ? (
              <QueryState query={listQuery} skeleton={<SkeletonText lines={8} className="p-4" />} isEmpty={() => false}>
                <InterviewMonth calendar={calendar} onOpen={open} onScheduleDay={onSchedule && ((date) => setPicking({ date }))} />
              </QueryState>
            ) : (
              <QueryState query={listQuery} skeleton={<SkeletonText lines={6} className="p-4" />} empty={empty}>
                <InterviewList
                  interviews={calendar.interviews}
                  focusId={calendar.highlightId}
                  todayKey={calendar.todayKey}
                  tomorrowKey={calendar.tomorrowKey}
                  onOpen={open}
                  empty={empty}
                />
              </QueryState>
            )}
          </div>
        </Panel>
      </div>
      <Suspense fallback={null}>
        {quickInterview && (
          <InterviewQuickView
            interview={quickInterview}
            autoReview={calendar.reviewFocus && quickInterview === focus}
            renderCv={renderCv}
            onClose={closeQuick}
          />
        )}
        {picking && (
          <SchedulePicker
            dateLabel={picking.date && new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'long', day: '2-digit', month: '2-digit' }).format(new Date(`${picking.date}T00:00:00`))}
            onClose={() => setPicking(null)}
            onPick={(applications) => {
              setPicking(null)
              const options = { initialDate: picking.date }
              if (applications.length === 1 || !onScheduleMany) onSchedule(applications[0], options)
              else onScheduleMany(applications, options)
            }}
          />
        )}
      </Suspense>
    </Page>
  )
}
