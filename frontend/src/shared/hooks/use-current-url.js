import { useLocation } from 'react-router'

export function useCurrentUrl() {
  const { pathname, search } = useLocation()
  return `${pathname}${search}`
}
