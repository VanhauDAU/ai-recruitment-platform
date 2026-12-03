import { useCallback, useSyncExternalStore } from 'react'

const canMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

/** `true` khi media query khớp; đọc thẳng từ trình duyệt và tự cập nhật khi khung nhìn đổi. */
export function useMediaQuery(query) {
  const subscribe = useCallback((onChange) => {
    if (!canMatchMedia()) return () => {}
    const mediaQuery = window.matchMedia(query)
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () => canMatchMedia() && window.matchMedia(query).matches, () => false)
}
