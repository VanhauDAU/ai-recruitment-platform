import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { applicationKeys } from '@/entities/application/application'
import { findCachedApplication } from './application-workspace'

const LIST_SCOPE = applicationKeys.recruiterLists()[1]

/** The cached row of `publicId` from any list page or Kanban column, kept in sync with the cache. */
export default function useCachedApplication(publicId) {
  const queryClient = useQueryClient()
  const cache = queryClient.getQueryCache()
  // Chỉ nghe kết quả mới của danh sách/cột Kanban; sự kiện "added" phát ra ngay lúc
  // component khác dựng query trong render và không được làm workspace render lại.
  const subscribe = useCallback((notify) => cache.subscribe((event) => {
    if (event.type === 'updated' && event.query.queryKey[1] === LIST_SCOPE) notify()
  }), [cache])
  return useSyncExternalStore(subscribe, () => (publicId ? findCachedApplication(queryClient, publicId) : null))
}
