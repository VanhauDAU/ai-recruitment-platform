import { useLocation } from 'react-router'

/** Địa chỉ trang đang xem (path + query), làm điểm quay lại cho trang được mở từ đây. */
export function useCurrentUrl() {
  const { pathname, search } = useLocation()
  return `${pathname}${search}`
}
