import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { ChevronDownIcon, LoaderCircleIcon } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { bannerQueries } from '@/entities/content/banner'
import { settingText, useSiteSettings } from '@/entities/system/site-settings'
import { BLOG_ROOT, blogQueries } from '@/entities/content/blog'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import { BlogCategoryNav } from './ui/BlogCategoryBar'
import { BlogCardRow } from './ui/BlogCard'
import BlogInlineBanner from './ui/BlogInlineBanner'
import FeaturedPosts, { SectionHeading } from './ui/FeaturedPosts'
import { useBlogPostFeed } from './model/use-blog-post-feed'
import { EmptyState, SkeletonBlock, SkeletonImage } from '@/shared/ui/core'

const PAGE_SIZE = 12

// Trang danh mục: khối nổi bật (4 bài mới nhất của danh mục) + 2 banner +
// danh sách bài viết với nút "Xem thêm" nạp nối tiếp (không phân trang).
export default function BlogCategory() {
  const { categorySlug } = useParams()
  const { settings } = useSiteSettings()
  const { data: categories = [] } = useQuery(blogQueries.categories())
  const { data: banners = [] } = useQuery(bannerQueries.public('blog_inline'))
  // Đổi danh mục -> khóa mới, danh sách về trang đầu.
  const { posts, loading, hasMore, loadingMore, loadMore } = useBlogPostFeed({ category: categorySlug }, { pageSize: PAGE_SIZE })

  const pageTitle = settingText(settings.blog_page_title, 'Cẩm nang nghề nghiệp')
  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === categorySlug),
    [categories, categorySlug],
  )

  useDocumentMetadata(
    activeCategory
      ? {
          title: activeCategory.seo_title || `${activeCategory.name} - ${pageTitle}`,
          description: activeCategory.description,
          canonicalPath: `/blog/danh-muc/${activeCategory.slug}`,
        }
      : null,
  )

  const featured = posts.slice(0, 4)
  const listed = posts.slice(4)

  return (
    <div className="bg-white">
      <BlogCategoryNav categories={categories} activeSlug={categorySlug} />

      <div className="mx-auto max-w-6xl px-3 pb-8 pt-4 sm:px-4 sm:pb-10 sm:pt-5">
        <nav className="flex min-w-0 items-center overflow-hidden whitespace-nowrap text-xs text-slate-400 sm:text-sm">
          <Link to="/" className="shrink-0 !text-[var(--brand-primary)] hover:!opacity-80">Trang chủ</Link>
          <span className="mx-1.5 shrink-0">›</span>
          <Link to={BLOG_ROOT} className="shrink-0 !text-[var(--brand-primary)] hover:!opacity-80">{pageTitle}</Link>
          <span className="mx-1.5 shrink-0">›</span>
          <span className="truncate font-medium text-slate-900">{activeCategory?.name || '...'}</span>
        </nav>
        <h1 className="mt-2 text-xl font-extrabold leading-7 text-slate-900 sm:text-3xl sm:leading-9">{activeCategory?.name || ''}</h1>
        {activeCategory?.description && <p className="mt-1 text-sm text-slate-500">{activeCategory.description}</p>}

        {loading ? (
          <CategorySkeleton />
        ) : posts.length === 0 ? (
          <EmptyState illustration="default" description="Danh mục chưa có bài viết" className="py-16" />
        ) : (
          <>
            <div className="mt-6">
              <FeaturedPosts posts={featured} />
            </div>

            {banners.length > 0 && (
              <div className="mt-7 grid auto-rows-fr grid-cols-1 gap-4 md:mt-8 md:grid-cols-2">
                <BlogInlineBanner banner={banners[0]} />
                {banners[1] && <BlogInlineBanner banner={banners[1]} />}
              </div>
            )}

            {(listed.length > 0 || hasMore) && (
              <div className="mt-10">
                <SectionHeading title="Danh sách bài viết" />
                <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
                  {listed.map((post) => <BlogCardRow key={post.public_id} post={post} large />)}
                  {loadingMore && Array.from({ length: 4 }).map((_, i) => <RowSkeleton key={`sk-${i}`} />)}
                </div>
                {hasMore && !loadingMore && (
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={loadMore}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--brand-primary)] bg-white px-6 py-2.5 text-sm font-bold text-[var(--brand-primary)] transition-colors duration-200 hover:bg-[var(--brand-primary-soft)]"
                    >
                      Xem thêm bài viết
                      <ChevronDownIcon className="text-xs" />
                    </button>
                  </div>
                )}
                {loadingMore && (
                  <div className="mt-6 flex justify-center text-[var(--brand-primary)]">
                    <LoaderCircleIcon className="text-xl" />
                  </div>
                )}
              </div>
            )}

            {banners.length > 2 && (
              <div className="mt-10">
                <BlogInlineBanner banner={banners[2]} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex gap-3 rounded-2xl border border-slate-200 p-3 sm:gap-4">
      <SkeletonImage className="!h-24 !w-28 shrink-0 !rounded-xl sm:!w-40" />
      <SkeletonBlock rows={1} className="flex-1 self-center" />
    </div>
  )
}

function CategorySkeleton() {
  return (
    <div className="mt-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 p-4">
          <SkeletonImage className="!h-56 !w-full" />
          <SkeletonBlock rows={2} className="mt-4" />
        </div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => <RowSkeleton key={i} />)}
        </div>
      </div>
    </div>
  )
}
