import { useEffect, useRef, useSyncExternalStore } from 'react'
import { getRealtimeStatus, subscribeRealtime, subscribeRealtimeStatus } from './realtime-socket'

export function useRealtimeOpen() {
  return useSyncExternalStore(subscribeRealtimeStatus, getRealtimeStatus, () => 'idle') === 'open'
}

export function useRealtimeEvents(handler, { enabled = true } = {}) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    if (!enabled) return undefined
    return subscribeRealtime((event) => latest.current(event))
  }, [enabled])
}
