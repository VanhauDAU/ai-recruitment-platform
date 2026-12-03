import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FolderIcon, PlusIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminBlogKeys,
  getAdminBlogCategories,
  invalidatePublicBlogCache,
  reorderAdminBlogCategories,
  updateAdminBlogCategory,
} from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, QueryState, Switch } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel } from '@/shared/ui/layout'
import { useSortableReorder } from '../model/use-sortable-reorder'
import CategoryFormDialog from './CategoryFormDialog'
import SortableList from './SortableList'

const EXPORT_COLUMNS = [
  { key: 'name', label: m.admin_blog_category_col_name() },
  { label: m.admin_blog_category_col_slug(), value: (category) => `/${category.slug}` },
  { label: m.admin_blog_category_col_posts(), value: (category) => category.post_count ?? 0 },
  { key: 'is_active', label: m.admin_blog_category_col_active() },
]

/** Danh mục bài viết: kéo thả đổi thứ tự hiển thị, bật/tắt, thêm/sửa trong hộp thoại. */
export default function CategoryManager() {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: adminBlogKeys.categories, queryFn: getAdminBlogCategories })
  const [editing, setEditing] = useState(null)
  const rows = query.data || []
  const { reorder, saving } = useSortableReorder({
    queryKey: adminBlogKeys.categories,
    rows,
    save: reorderAdminBlogCategories,
    successMessage: 'Đã cập nhật thứ tự danh mục.',
    errorMessage: 'Không thể đổi thứ tự danh mục. Thứ tự cũ đã được khôi phục.',
  })
  const toggle = useMutation({
    mutationFn: ({ category, active }) => updateAdminBlogCategory(category.public_id, { is_active: active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
      invalidatePublicBlogCache(queryClient)
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_blog_category_toggle_failed())),
  })

  return (
    <Panel
      flush
      title="Danh mục bài viết"
      description="Giữ và kéo tay nắm để đổi thứ tự hiển thị. Tắt danh mục chỉ ẩn khỏi điều hướng và mục chuyên đề, không gỡ các bài viết đã xuất bản."
      actions={(
        <>
          <DataActions
            rows={rows}
            columns={EXPORT_COLUMNS}
            filename="danh-muc-bai-viet"
            exportLabel={m.admin_blog_category_export({ count: rows.length })}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
          <Button variant="primary" size="sm" icon={<PlusIcon aria-hidden />} onClick={() => setEditing({})}>Thêm danh mục</Button>
        </>
      )}
    >
      <QueryState query={query} empty={<EmptyState compact icon={<FolderIcon />} title={m.admin_blog_category_empty()} />}>
        <SortableList
          rows={rows}
          ariaLabel="Danh mục bài viết"
          disabled={saving}
          handleLabel={(category) => `Kéo để sắp xếp danh mục ${category.name}`}
          overlayTestId="category-drag-overlay"
          overlay={(category) => (
            <>
              <p className="truncate font-medium">{category.name}</p>
              <p className="truncate text-xs text-fg-subtle">/{category.slug}</p>
            </>
          )}
          onReorder={reorder}
          renderRow={(category) => (
            <>
              <span className="w-6 shrink-0 text-center text-sm tabular-nums text-fg-subtle">{category.order}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{category.name}</p>
                <p className="truncate text-xs text-fg-subtle">/{category.slug} · {m.admin_blog_category_posts({ count: category.post_count ?? 0 })}</p>
              </div>
              <Switch
                size="sm"
                checked={category.is_active}
                disabled={toggle.isPending}
                aria-label={m.admin_blog_category_toggle({ name: category.name })}
                onChange={(active) => toggle.mutate({ category, active })}
              />
              <Button size="sm" variant="ghost" onClick={() => setEditing(category)}>Sửa</Button>
            </>
          )}
        />
      </QueryState>
      <CategoryFormDialog category={editing} onClose={() => setEditing(null)} />
    </Panel>
  )
}
