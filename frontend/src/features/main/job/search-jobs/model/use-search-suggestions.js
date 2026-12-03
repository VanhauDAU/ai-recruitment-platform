import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getJobSearchSuggestions, jobKeys } from '@/entities/job/job'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'

const MIN_KEYWORD_LENGTH = 2
const EMPTY = { suggestions: [], companies: [], categories: [], did_you_mean: null, popular: [] }

/** Gợi ý nhóm của backend; ô trống (hoặc 1 ký tự) lấy từ khóa phổ biến. */
export default function useSearchSuggestions({ isOpen, keyword, searchBy }) {
  const debounced = useDebouncedValue(keyword.trim(), 200)
  const query = debounced.length >= MIN_KEYWORD_LENGTH ? debounced : ''
  const { data, isFetching } = useQuery({
    queryKey: jobKeys.searchSuggest(query, searchBy),
    queryFn: () => getJobSearchSuggestions(query, searchBy),
    enabled: isOpen,
    staleTime: 60_000,
    placeholderData: query ? keepPreviousData : undefined,
  })
  return { data: data ?? EMPTY, query, loading: isFetching }
}
