import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MergeIcon, PencilIcon, PlusIcon, TagIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import {
  adminBlogKeys,
  deleteAdminBlogTag,
  getAdminBlogTags,
  updateAdminBlogTag,
} from '@/entities/content/blog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { sortRows } from '@/shared/lib/sort-rows'
import { toast } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Button, EmptyState, Pagination, QueryState, SearchInput, Switch } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import RowActions from '@/shared/ui/data-table/RowActions'
import { FilterChips, Panel, Toolbar } from '@/shared/ui/layout'
import { findSimilarTagGroups } from '../model/tag-groups'
import { filterTags } from '../model/tag-list'
import TagFormDialog from './TagFormDialog'
import TagMergeDialog from './TagMergeDialog'

const PAGE_SIZE = 20
const TITLE = 'Quản lý thẻ bài viết'
const visibilityLabel = (tag) => (tag.is_active ? m.admin_blog_tag_visible() : m.admin_blog_tag_hidden())
const EXPORT_COLUMNS = [
  { key: 'name', label: m.admin_blog_tag_csv_name() },
  { key: 'slug', label: m.admin_blog_tag_csv_slug() },
  { key: 'post_count', label: m.admin_blog_tag_csv_posts() },
  { key: 'working_copy_count', label: m.admin_blog_tag_csv_drafts() },
  { label: m.admin_blog_tag_csv_status(), value: visibilityLabel },
]

/** Chuẩn hóa thẻ bài viết: tìm, lọc hiển thị, bật/tắt, sửa, gộp thẻ trùng và xóa thẻ không còn dùng. */
export default function BlogTagManagement() {
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const [query, setQuery] = useState('')
  const [visibility, setVisibility] = useState('')
  const [ordering, setOrdering] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [merging, setMerging] = useState(null)
  const tagsQuery = useQuery({
    queryKey: adminBlogKeys.tags(),
    queryFn: ({ signal }) => getAdminBlogTags({}, { signal }),
  })
  const tags = tagsQuery.data || []
  const rows = sortRows(filterTags(tags, { query, visibility }), ordering)
  const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const similarGroups = findSimilarTagGroups(tags)
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminBlogKeys.root })
  const filterBy = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  const visibilityMutation = useMutation({
    mutationFn: ({ tag, is_active }) => updateAdminBlogTag(tag.public_id, { is_active }),
    onSuccess: refresh,
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không thể đổi trạng thái thẻ.')),
  })
  const confirmDelete = (tag) => requestConfirmation({
    title: 'Xóa thẻ',
    description: <>Bạn có chắc muốn xóa thẻ <strong>{tag.name}</strong>? Chỉ thẻ chưa được bài viết hoặc bản sửa nào sử dụng mới có thể xóa.</>,
    confirmText: 'Xóa thẻ',
    danger: true,
    onConfirm: () => deleteAdminBlogTag(tag.public_id).then(() => {
      toast.success('Đã xóa thẻ không còn sử dụng.')
      refresh()
    }),
    onConfirmError: (error) => toast.error(getApiErrorMessage(error, 'Không thể xóa thẻ đang được sử dụng.')),
  })

  const columns = [
    {
      key: 'name',
      title: 'Tên thẻ',
      sortField: 'name',
      card: 'title',
      render: (tag) => (
        <div className="min-w-0 max-w-[20rem]">
          <p className="truncate font-medium">{tag.name}</p>
          <p className="truncate text-xs text-fg-subtle">/{tag.slug}</p>
        </div>
      ),
    },
    { key: 'post_count', title: 'Số bài sử dụng', sortField: 'post_count', align: 'right' },
    { key: 'working_copy_count', hideBelow: 'md', title: 'Bản sửa', sortField: 'working_copy_count', align: 'right' },
    {
      key: 'is_active',
      title: 'Trạng thái',
      sortField: 'is_active',
      render: (tag) => (
        <span className="inline-flex items-center gap-2">
          <Switch
            size="sm"
            aria-label={`Hiển thị thẻ ${tag.name}`}
            checked={tag.is_active}
            disabled={visibilityMutation.isPending}
            onChange={(is_active) => visibilityMutation.mutate({ tag, is_active })}
          />
          {visibilityLabel(tag)}
        </span>
      ),
    },
    {
      key: 'actions',
      align: 'right',
      card: 'plain',
      render: (tag) => (
        <RowActions
          items={[
            { key: 'edit', iconOnly: true, label: m.admin_blog_tag_edit({ name: tag.name }), icon: <PencilIcon aria-hidden />, onSelect: () => setEditing(tag) },
            { key: 'merge', iconOnly: true, label: m.admin_blog_tag_merge_item({ name: tag.name }), icon: <MergeIcon aria-hidden />, onSelect: () => setMerging(tag) },
            { key: 'delete', danger: true, label: m.admin_blog_tag_delete({ name: tag.name }), icon: <Trash2Icon aria-hidden />, disabled: tag.usage_count > 0, onSelect: () => confirmDelete(tag) },
          ]}
        />
      ),
    },
  ]

  return (
    <Panel
      flush
      title={TITLE}
      description="Chuẩn hóa, gộp và kiểm soát thẻ dùng trong Cẩm nang nghề nghiệp."
      actions={<Button variant="primary" size="sm" icon={<PlusIcon aria-hidden />} onClick={() => setEditing({})}>Thêm thẻ</Button>}
    >
      {similarGroups.length > 0 && (
        <div className="px-3 pt-3">
          <Alert
            tone="warning"
            title={m.admin_blog_tag_similar({
              count: similarGroups.length,
              groups: similarGroups.slice(0, 3).map((group) => group.map((tag) => tag.name).join(' ↔ ')).join(' · '),
            })}
          />
        </div>
      )}
      <Toolbar
        start={<SearchInput aria-label={m.admin_blog_tag_search()} placeholder="Tìm theo tên hoặc slug" value={query} onChange={filterBy(setQuery)} />}
        // Bộ lọc giữ trong state cục bộ nên không có liên kết chia sẻ.
        end={(
          <DataActions
            rows={pageRows}
            columns={EXPORT_COLUMNS}
            filename={`the-bai-viet-trang-${page}`}
            onRefresh={() => tagsQuery.refetch()}
            refreshing={tagsQuery.isFetching}
          />
        )}
      >
        <FilterChips
          ariaLabel={m.admin_blog_tag_visibility()}
          value={visibility}
          onChange={filterBy(setVisibility)}
          items={[
            { value: 'active', label: 'Đang hiển thị', count: tags.filter((tag) => tag.is_active).length },
            { value: 'hidden', label: 'Đã ẩn', count: tags.filter((tag) => !tag.is_active).length },
          ]}
        />
      </Toolbar>
      <QueryState query={tagsQuery} isEmpty={() => false} skeleton={<DataTable columns={columns} loading caption={TITLE} />}>
        <DataTable
          columns={columns}
          rows={pageRows}
          caption={TITLE}
          ordering={ordering}
          onOrderingChange={filterBy(setOrdering)}
          empty={<EmptyState compact icon={<TagIcon />} title="Không có thẻ phù hợp" />}
        />
        {rows.length > 0 && <div className="px-3 py-2"><Pagination page={page} pageSize={PAGE_SIZE} total={rows.length} onChange={setPage} /></div>}
      </QueryState>
      <TagFormDialog tag={editing} onClose={() => setEditing(null)} onSaved={refresh} />
      <TagMergeDialog source={merging} tags={tags} onClose={() => setMerging(null)} onMerged={refresh} />
      {confirmationModal}
    </Panel>
  )
}
