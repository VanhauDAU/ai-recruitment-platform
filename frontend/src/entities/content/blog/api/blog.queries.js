import { queryOptions } from '@tanstack/react-query'
import { getBlogCategories, getBlogHome, getBlogPinnedPosts, getBlogPost } from './blog.api'
import { blogKeys } from './blog.keys'

// Trang chủ blog, danh mục và bài ghim đổi ít: dùng chung 5 phút giữa header, /blog và sidebar.
const CATALOG_STALE_TIME = 5 * 60 * 1000

export const blogQueries = {
  home: () => queryOptions({ queryKey: blogKeys.home(), queryFn: getBlogHome, staleTime: CATALOG_STALE_TIME }),
  categories: () => queryOptions({ queryKey: blogKeys.categories(), queryFn: getBlogCategories, staleTime: CATALOG_STALE_TIME }),
  pinned: () => queryOptions({ queryKey: blogKeys.pinned(), queryFn: getBlogPinnedPosts, staleTime: CATALOG_STALE_TIME }),
  post: (slug) => queryOptions({ queryKey: blogKeys.post(slug), queryFn: () => getBlogPost(slug) }),
}

/** Gọi sau khi quản trị đổi bài/danh mục/ghim: trang blog công khai trong cùng phiên tải lại. */
export function invalidatePublicBlogCache(queryClient) {
  return queryClient.invalidateQueries({ queryKey: blogKeys.all })
}
