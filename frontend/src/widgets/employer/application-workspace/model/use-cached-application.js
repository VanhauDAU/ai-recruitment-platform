import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { findCachedApplication } from './application-workspace'

const LIST_SCOPE = applicationKeys.recruiterLists()[1]

export default function useCachedApplication(publicId) {
  const queryClient = useQueryClient()
  const cache = queryClient.getQueryCache()
  const subscribe = useCallback((notify) => cache.subscribe((event) => {
    if (event.type === 'updated' && event.query.queryKey[1] === LIST_SCOPE) notify()
  }), [cache])
  return useSyncExternalStore(subscribe, () => (publicId ? findCachedApplication(queryClient, publicId) : null))
}
