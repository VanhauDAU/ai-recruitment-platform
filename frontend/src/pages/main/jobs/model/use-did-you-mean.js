import { useQuery } from '@tanstack/react-query'
import { getJobSearchSuggestions, jobKeys } from '@/entities/job/job'

/** Từ khóa gần nhất (sửa lỗi gõ) khi tìm kiếm không ra tin nào; null nếu không cần. */
export default function useDidYouMean({ keyword, searchBy, empty }) {
  const query = keyword.trim()
  const { data } = useQuery({
    queryKey: jobKeys.searchSuggest(query, searchBy),
    queryFn: () => getJobSearchSuggestions(query, searchBy),
    enabled: empty && query.length >= 2,
    staleTime: 60_000,
  })
  return empty ? data?.did_you_mean ?? null : null
}
