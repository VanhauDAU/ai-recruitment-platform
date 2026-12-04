import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { getInterviewers, getInterviews, getInterviewSummary, interviewKeys } from '@/entities/messaging/interview'
import { addDays, dayKey, listRange, monthGrid, monthKey, parseMonth, RANGES } from './calendar-range'

// Bộ lọc trạng thái trên trang lịch → trạng thái lưu của lịch hẹn.
export const STATUS_FILTERS = {
  awaiting: 'proposed',
  confirmed: 'accepted',
  reschedule_requested: 'reschedule_requested',
  stopped: 'cancelled,declined',
}

const FILTER_KEYS = ['status', 'q', 'scope', 'member']

/**
 * URL-driven state of the interview calendar: view (list | month), the list range or the
 * month, filters, the interview to open (`itv`, from a notification) or only to point at
 * (`highlight`, from "Xem trên lịch") — and the server data for it. The
 * application drawer of the page reads `application` / `tab` from the same URL.
 */
export default function useInterviewCalendar() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view = searchParams.get('view') === 'month' ? 'month' : 'list'
  const rawRange = searchParams.get('range')
  const range = rawRange === 'custom' || RANGES.includes(rawRange) ? rawRange : 'next30'
  const from = searchParams.get('from') || ''
  const to = searchParams.get('to') || ''
  const month = parseMonth(searchParams.get('month'))
  const selectedDay = searchParams.get('day') || ''
  const focusId = searchParams.get('itv') || ''
  const highlight = searchParams.get('highlight') || ''
  const filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) || ''])),
    [searchParams],
  )

  const bounds = useMemo(() => {
    if (view === 'month') {
      const days = monthGrid(month)
      return { from: days[0].date, to: days.at(-1).date, days }
    }
    return listRange(range, { from, to })
  }, [view, month, range, from, to])

  const filterParams = useMemo(() => {
    const params = { scope: filters.scope === 'company' ? 'company' : 'mine' }
    if (filters.status && STATUS_FILTERS[filters.status]) params.status = STATUS_FILTERS[filters.status]
    if (filters.q) params.q = filters.q
    if (params.scope === 'company' && filters.member) params.member = filters.member
    return params
  }, [filters])

  const listParams = useMemo(
    () => ({ ...filterParams, date_from: dayKey(bounds.from), date_to: dayKey(bounds.to) }),
    [filterParams, bounds],
  )
  const listQuery = useQuery({
    queryKey: interviewKeys.list(listParams),
    queryFn: () => getInterviews(listParams),
    placeholderData: keepPreviousData,
  })
  const summaryParams = useMemo(
    () => ({ scope: filterParams.scope, ...(filterParams.member ? { member: filterParams.member } : {}) }),
    [filterParams],
  )
  const summaryQuery = useQuery({
    queryKey: interviewKeys.summary(summaryParams),
    queryFn: () => getInterviewSummary(summaryParams),
    placeholderData: keepPreviousData,
  })
  const companyScope = summaryQuery.data?.company_scope === true
  const membersQuery = useQuery({
    queryKey: interviewKeys.interviewers(),
    queryFn: getInterviewers,
    enabled: companyScope && filterParams.scope === 'company',
    staleTime: 5 * 60_000,
  })
  // Buổi được mở từ thông báo có thể nằm ngoài khoảng đang xem: đọc riêng theo mã.
  const focusQuery = useQuery({
    queryKey: interviewKeys.list({ interview: focusId }),
    queryFn: () => getInterviews({ interview: focusId }),
    enabled: Boolean(focusId),
  })

  function update(mutate, options = { replace: true }) {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, options)
  }
  const setParams = (values, options) => update((next) => {
    Object.entries(values).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
  }, options)

  const interviews = useMemo(() => listQuery.data || [], [listQuery.data])
  // "Hôm nay" của trang, chốt lúc mở (đủ cho một phiên làm việc).
  const [today] = useState(() => new Date())

  return {
    view,
    range,
    from: bounds.from,
    to: bounds.to,
    month,
    monthDays: bounds.days || [],
    selectedDay,
    filters,
    interviews,
    listQuery,
    // Bộ lọc gửi server của khoảng đang xem (dùng lại khi xuất Excel).
    queryParams: listParams,
    summary: summaryQuery.data,
    companyScope,
    members: membersQuery.data || [],
    focus: focusQuery.data?.[0] || null,
    // Thông báo "mời bạn đánh giá" (`review=1`): buổi mở kèm phiếu chấm.
    reviewFocus: searchParams.has('review'),
    // Buổi được tô sáng: mở từ thông báo, hoặc chỉ trỏ tới từ "Xem trên lịch" (không mở gì).
    highlightId: highlight || focusId,
    hasFilters: FILTER_KEYS.some((key) => filters[key]),
    setView: (next) => setParams({ view: next === 'month' ? 'month' : '', day: '' }),
    setRange: (next, extra = {}) => setParams({ range: next === 'next30' ? '' : next, from: '', to: '', ...extra }),
    setCustomRange: (start, end) => setParams({ range: 'custom', from: start, to: end }),
    setMonth: (date) => setParams({ month: monthKey(date) === monthKey(today) ? '' : monthKey(date), day: '' }),
    shiftMonth: (offset) => setParams({ month: monthKey(new Date(month.getFullYear(), month.getMonth() + offset, 1)), day: '' }),
    selectDay: (key) => setParams({ day: key === selectedDay ? '' : key }),
    // "+n" trong ô tháng: xem danh sách đúng ngày đó.
    showDay: (key) => setParams({ view: '', range: 'custom', from: key, to: key, day: '' }),
    setFilters: (values) => setParams(values),
    clearFilters: () => update((next) => FILTER_KEYS.forEach((key) => next.delete(key))),
    focusInterview: (id) => setParams({ itv: id }, { replace: false }),
    clearFocus: () => setParams({ itv: '', review: '' }),
    todayKey: dayKey(today),
    tomorrowKey: dayKey(addDays(today, 1)),
  }
}
