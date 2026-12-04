import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useListParams } from '@/shared/hooks/use-list-params'

export const EVENT_FEED_PAGE_SIZE = 20

export default function useEventFeed({ filterKeys, queryKey, fetchPage }) {
  const list = useListParams({ keys: filterKeys, searchKey: null })
  const query = useQuery({
    queryKey: queryKey(list.params),
    queryFn: () => fetchPage(list.params),
    placeholderData: keepPreviousData,
  })
  return { list, query }
}
