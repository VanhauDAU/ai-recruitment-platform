import { useQuery } from '@tanstack/react-query'
import { getGoogleConnection } from '../api/google-connection.api'
import { googleConnectionKeys } from '../api/google-connection.keys'

// Kết nối ở tab khác (trang Tích hợp) rồi quay lại form là dùng được ngay.
export function useGoogleConnection({ enabled = true } = {}) {
  return useQuery({
    queryKey: googleConnectionKeys.status,
    queryFn: getGoogleConnection,
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: 'always',
  })
}
