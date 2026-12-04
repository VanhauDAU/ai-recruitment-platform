import { REDUCED_MOTION_QUERY } from '@/shared/lib/motion'
import { useMediaQuery } from './use-media-query'

export function useReducedMotion() {
  return useMediaQuery(REDUCED_MOTION_QUERY)
}
