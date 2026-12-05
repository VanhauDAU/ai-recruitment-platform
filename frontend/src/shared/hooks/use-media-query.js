import { useCallback, useSyncExternalStore } from 'react'

const canMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

export function useMediaQuery(query) {
  const subscribe = useCallback((onChange) => {
    if (!canMatchMedia()) return () => {}
    const mediaQuery = window.matchMedia(query)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => canMatchMedia() && window.matchMedia(query).matches, () => false)
}
