import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

const DEFAULT_STATUS = 'pending'
const DEFAULT_ORDERING = '-created_at'
const KEYS = [
  'report_status',
  'report_reason',
  'report_q',
  'report_created_from',
  'report_created_to',
  'report_ordering',
  'report_page',
]

/**
 * Bộ lọc hàng chờ báo cáo nằm trên URL. Tên có tiền tố `report_` vì cùng trang với tab danh sách
 * tin (`?tab=reports`), nên không dùng `useListParams` (nó dùng `page` và xóa lọc là xóa cả `tab`).
 * `report_status=all` là mọi trạng thái; bỏ trống là mặc định "chờ xử lý".
 */
export function useReportParams() {
  const [searchParams, setSearchParams] = useSearchParams()
  const read = (key) => searchParams.get(key) || ''
  const filters = {
    status: read('report_status') || DEFAULT_STATUS,
    reason: read('report_reason'),
    q: read('report_q'),
    createdFrom: read('report_created_from'),
    createdTo: read('report_created_to'),
    ordering: read('report_ordering'),
  }
  const page = Math.max(Number.parseInt(read('report_page'), 10) || 1, 1)

  const set = useCallback((changes, { keepPage = false, replace = false } = {}) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, String(value))
        else next.delete(key)
      })
      if (!keepPage) next.delete('report_page')
      return next
    }, { replace })
  }, [setSearchParams])

  // Ô tìm kiếm gõ tới đâu ghi URL tới đó sau 400 ms; back/forward cập nhật lại ô.
  const [search, setSearchValue] = useState(filters.q)
  const [syncedQ, setSyncedQ] = useState(filters.q)
  const timer = useRef(null)
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q)
    if (search.trim() !== filters.q) setSearchValue(filters.q)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const setSearch = (value) => {
    setSearchValue(value)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => set({ report_q: value.trim() }, { replace: true }), 400)
  }

  const clear = () => {
    window.clearTimeout(timer.current)
    setSearchValue('')
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      KEYS.forEach((key) => next.delete(key))
      return next
    })
  }

  const { status, reason, q, createdFrom, createdTo, ordering } = filters
  const params = useMemo(() => ({
    ...(status !== 'all' && { status }),
    ...(reason && { reason }),
    ...(q && { q }),
    ...(createdFrom && { created_from: createdFrom }),
    ...(createdTo && { created_to: createdTo }),
    ordering: ordering || DEFAULT_ORDERING,
    page,
  }), [createdFrom, createdTo, ordering, page, q, reason, status])

  return {
    filters,
    page,
    params,
    search,
    setSearch,
    activeFilterCount: [q, reason, createdFrom || createdTo, status !== DEFAULT_STATUS].filter(Boolean).length,
    setStatus: (value) => set({ report_status: value === DEFAULT_STATUS ? '' : value }),
    setReason: (value) => set({ report_reason: value }),
    setCreatedRange: (range) => set({ report_created_from: range?.from, report_created_to: range?.to }),
    setOrdering: (value) => set({ report_ordering: value }),
    setPage: (next) => set({ report_page: next > 1 ? next : '' }, { keepPage: true }),
    clear,
  }
}
