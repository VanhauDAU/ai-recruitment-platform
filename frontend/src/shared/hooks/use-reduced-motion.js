import { REDUCED_MOTION_QUERY } from '@/shared/lib/motion'
import { useMediaQuery } from './use-media-query'

/** `true` khi người dùng bật giảm chuyển động; tự cập nhật khi họ đổi cài đặt. */
export function useReducedMotion() {
  return useMediaQuery(REDUCED_MOTION_QUERY)
}
