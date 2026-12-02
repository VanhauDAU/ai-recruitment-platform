import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

const SORT_KEY = 'ordering'

/**
 * Bộ lọc, sắp xếp và trang của một danh sách nằm trên URL (chia sẻ link, back/forward).
 * - `keys`: tên query param là bộ lọc (kể cả `ordering`); `page` xử lý riêng.
 * - `searchKey`: ô tìm kiếm gõ tới đâu ghi URL tới đó sau `delay` ms.
 * Đổi bộ lọc đưa về trang 1; xóa lọc giữ nguyên thứ tự sắp xếp.
 */
export function useListParams({ keys, searchKey = 'q', delay = 400 }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const keyList = keys.join(',')
  const filters = useMemo(
    () => Object.fromEntries(keyList.split(',').map((key) => [key, searchParams.get(key) || ''])),
    [keyList, searchParams],
  )
  const page = Math.max(Number(searchParams.get('page')) || 1, 1)
  const urlSearch = searchKey ? filters[searchKey] : ''
  const [typed, setTyped] = useState({ value: urlSearch, fromUrl: urlSearch })
  const timer = useRef(null)

  // Theo back/forward mà không cắt chữ người dùng đang gõ (cập nhật trong render khi URL đổi).
  if (typed.fromUrl !== urlSearch) {
    setTyped({ value: typed.value.trim() === urlSearch ? typed.value : urlSearch, fromUrl: urlSearch })
  }
  const search = typed.value
  const setSearchValue = useCallback((value) => setTyped((current) => ({ ...current, value })), [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Cập nhật dạng hàm để lần tìm kiếm trễ không ghi đè tab/trang mới hơn.
  const set = useCallback((next, options) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      Object.entries(next).forEach(([key, value]) => {
        if (value || value === 0) params.set(key, String(value))
        else params.delete(key)
      })
      if (!Object.hasOwn(next, 'page')) params.delete('page')
      if (params.get('page') === '1') params.delete('page')
      return params
    }, options)
  }, [setSearchParams])

  const setSearch = useCallback((value) => {
    setSearchValue(value)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => set({ [searchKey]: value.trim() }, { replace: true }), delay)
  }, [delay, searchKey, set, setSearchValue])

  const clear = useCallback(() => {
    window.clearTimeout(timer.current)
    setSearchValue('')
    const ordering = filters[SORT_KEY]
    setSearchParams(ordering ? { [SORT_KEY]: ordering } : {})
  }, [filters, setSearchParams, setSearchValue])

  const hasFilters = Object.entries(filters).some(([key, value]) => key !== SORT_KEY && Boolean(value))
  // Tham số gửi API: chỉ giá trị khác rỗng, luôn có `page`.
  const params = useMemo(() => {
    const result = { page }
    Object.entries(filters).forEach(([key, value]) => {
      if (value) result[key] = value
    })
    return result
  }, [filters, page])

  return {
    filters,
    page,
    params,
    hasFilters,
    search,
    set,
    setSearch,
    setPage: (next) => set({ page: next > 1 ? next : '' }),
    setOrdering: (value) => set({ [SORT_KEY]: value }),
    clear,
  }
}
