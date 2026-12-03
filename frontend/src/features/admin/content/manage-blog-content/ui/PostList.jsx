import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { adminBlogKeys, getAdminBlogCategories, getAdminBlogPosts, getAdminBlogSummary } from '@/entities/content/blog'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, Combobox, EmptyState, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { STATUS_OPTIONS } from '../model/post-status'
import { usePostStatusAction } from '../model/use-post-status-action'
import PostActionMenu from './PostActionMenu'
import PostStatusDialog from './PostStatusDialog'
import { POST_EXPORT_COLUMNS, postColumns } from './post-columns'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = '-updated_at'
// `status` là tên param các link khác (menu, hàng chờ) dùng để mở danh sách đã lọc.
const FILTER_KEYS = ['q', 'status', 'category', 'ordering']

/** Danh sách bài viết: lọc theo trạng thái/danh mục/từ khóa trên URL, sắp xếp theo cột, đổi trạng thái hàng loạt. */
export default function PostList() {
  const list = useListParams({ keys: FILTER_KEYS })
  const { filters } = list
  const params = { ...list.params, ordering: filters.ordering || DEFAULT_ORDERING, page_size: PAGE_SIZE }
  const postsQuery = useQuery({
    queryKey: adminBlogKeys.posts(params),
    queryFn: ({ signal }) => getAdminBlogPosts(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({ queryKey: adminBlogKeys.summary, queryFn: getAdminBlogSummary })
  const categoriesQuery = useQuery({ queryKey: adminBlogKeys.categories, queryFn: getAdminBlogCategories })

  // Lựa chọn gắn với bộ lọc/trang đang xem: đổi bộ lọc là bỏ chọn.
  const scope = JSON.stringify(params)
  const [selection, setSelection] = useState({ scope, ids: [] })
  const selectedIds = selection.scope === scope ? selection.ids : []
  const setSelectedIds = (ids) => setSelection({ scope, ids })
  const statusAction = usePostStatusAction({ onDone: () => setSelectedIds([]) })

  const rows = postsQuery.data?.results || []
  const selectedPosts = rows.filter((post) => selectedIds.includes(post.public_id))
  const stats = summaryQuery.data || {}
  const columns = postColumns({ onAction: statusAction.request })

  return (
    <div className="flex flex-col gap-4">
      <StatTiles
        ariaLabel={m.admin_blog_status_filter()}
        value={filters.status}
        onChange={(status) => list.set({ status })}
        items={[{ value: '', label: 'Tất cả' }, ...STATUS_OPTIONS].map((item) => ({
          key: item.value || 'all',
          value: item.value,
          label: item.label,
          count: summaryQuery.data ? formatNumber(stats[item.value || 'all'] || 0) : undefined,
        }))}
      />
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label={m.admin_blog_search()}
              placeholder="Tìm tiêu đề hoặc slug"
              value={list.search}
              onChange={list.setSearch}
            />
          )}
          end={(
            <>
              {list.hasFilters && <Button variant="ghost" onClick={list.clear}>Xóa bộ lọc</Button>}
              <DataActions
                rows={rows}
                columns={POST_EXPORT_COLUMNS}
                filename={`bai-viet-trang-${list.page}`}
                exportLabel={m.admin_blog_export_page({ count: rows.length, page: list.page })}
                refreshing={postsQuery.isFetching || summaryQuery.isFetching}
                onRefresh={() => Promise.all([postsQuery.refetch(), summaryQuery.refetch(), categoriesQuery.refetch()])}
              />
            </>
          )}
        >
          <div className="w-full sm:w-56">
            <Combobox
              aria-label={m.admin_blog_category_filter()}
              placeholder="Danh mục"
              loading={categoriesQuery.isPending}
              value={filters.category}
              options={(categoriesQuery.data || []).map((item) => ({ value: item.public_id, label: item.name }))}
              onChange={(category) => list.set({ category })}
            />
          </div>
        </Toolbar>
        <QueryState
          query={postsQuery}
          errorTitle="Không thể tải danh sách bài viết"
          isEmpty={() => false}
          skeleton={<DataTable columns={columns} loading caption={m.admin_nav_blog()} />}
        >
          <div aria-busy={postsQuery.isFetching} className={postsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <DataTable
              columns={columns}
              rows={rows}
              caption={m.admin_nav_blog()}
              ordering={filters.ordering}
              onOrderingChange={list.setOrdering}
              selectedKeys={selectedIds}
              onSelectionChange={setSelectedIds}
              bulkActions={(
                <PostActionMenu
                  posts={selectedPosts}
                  onAction={statusAction.request}
                  label={`Đổi trạng thái ${selectedPosts.length} bài`}
                />
              )}
              empty={<EmptyState compact title="Không có bài viết phù hợp" />}
            />
          </div>
        </QueryState>
      </Panel>
      <Pagination page={list.page} pageSize={PAGE_SIZE} total={postsQuery.data?.count || 0} onChange={list.setPage} />
      <PostStatusDialog statusAction={statusAction} />
    </div>
  )
}
