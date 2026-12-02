import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useListParams } from '@/shared/hooks/use-list-params'

// Page size of the notification and history endpoints (DRF `PAGE_SIZE`).
export const EVENT_FEED_PAGE_SIZE = 20

/**
 * One page of a feed endpoint with its filters and page on the URL, so a link or
 * back/forward restores the same view. `filterKeys` are the query params of the API.
 */
export default function useEventFeed({ filterKeys, queryKey, fetchPage }) {
  const list = useListParams({ keys: filterKeys, searchKey: null })
  const query = useQuery({
    queryKey: queryKey(list.params),
    queryFn: () => fetchPage(list.params),
    // Keep the rows and group counts on screen while another filter or page loads.
    placeholderData: keepPreviousData,
  })
  return { list, query }
}
