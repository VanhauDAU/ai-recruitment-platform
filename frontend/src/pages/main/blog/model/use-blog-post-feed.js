import { useInfiniteQuery } from '@tanstack/react-query'
import { blogKeys, getBlogPosts } from '@/entities/content/blog'

/**
 * Danh sách bài viết nạp nối tiếp ("Xem thêm") theo bộ lọc (`category` hoặc `tag`). Đổi bộ lọc
 * là một khóa mới nên danh sách tự về trang đầu; lỗi trang đầu hiện như danh sách rỗng.
 */
export function useBlogPostFeed(filter, { pageSize, enabled = true }) {
  const params = { ...filter, page_size: pageSize }
  const query = useInfiniteQuery({
    queryKey: blogKeys.posts(params),
    queryFn: ({ pageParam }) => getBlogPosts({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (lastPage.next ? pages.length + 1 : undefined),
    enabled,
  })
  const pages = query.data?.pages || []
  const first = pages[0]
  return {
    posts: pages.flatMap((page) => page.results || []),
    total: typeof first?.count === 'number' ? first.count : (first?.results || []).length,
    loading: query.isPending,
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    loadMore: () => query.fetchNextPage(),
  }
}
