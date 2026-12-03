import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownIcon, ArrowUpIcon, FolderOpenIcon, PencilLineIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminKnowledgeKeys,
  getAdminKnowledgeCategories,
  knowledgeErrorMessage,
  reorderAdminKnowledgeCategories,
  setAdminKnowledgeCategoryActive,
} from '@/entities/content/knowledgebase'
import { message } from '@/shared/lib/toast'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { EmptyState, IconButton, QueryState, Sheet, StatusDot, Switch } from '@/shared/ui/core'
import KnowledgeCategoryForm from './KnowledgeCategoryForm'

function CategoryRow({ category, index, total, reordering, toggling, onEdit, onMove, onToggle }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)] gap-3 py-3 sm:grid-cols-[28px_minmax(0,1fr)_auto]">
      <span className="grid size-7 place-items-center rounded-lg bg-brand-soft text-sm font-bold text-brand-strong">{index + 1}</span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{category.name}</strong>
          <StatusDot tone={category.is_active ? 'success' : 'neutral'}>{category.is_active ? 'Đang hiển thị' : 'Đang ẩn'}</StatusDot>
        </div>
        <p className="mt-1 mb-1.5 text-sm text-fg-muted">{category.description || 'Chưa có mô tả chuyên mục.'}</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-subtle">
          <span>{category.article_count} bài viết</span>
          <span>{category.public_article_count} công khai</span>
          <span>Rà soát mỗi {category.review_interval_days} ngày</span>
        </div>
      </div>
      <div className="col-start-2 flex items-center gap-1 sm:col-start-auto">
        <IconButton size="sm" label={`Sửa ${category.name}`} onClick={() => onEdit(category)}><PencilLineIcon aria-hidden /></IconButton>
        <IconButton size="sm" label={`Đưa ${category.name} lên`} disabled={index === 0 || reordering} onClick={() => onMove(index, -1)}>
          <ArrowUpIcon aria-hidden />
        </IconButton>
        <IconButton size="sm" label={`Đưa ${category.name} xuống`} disabled={index === total - 1 || reordering} onClick={() => onMove(index, 1)}>
          <ArrowDownIcon aria-hidden />
        </IconButton>
        <Switch
          size="sm"
          aria-label={category.name}
          labels={['Bật', 'Ẩn']}
          checked={category.is_active}
          loading={toggling}
          onChange={(active) => onToggle(category, active)}
        />
      </div>
    </li>
  )
}

/** Sắp xếp chuyên mục trung tâm trợ giúp, bật/ẩn và đặt chu kỳ rà soát mặc định. */
export default function KnowledgeCategoryManager({ open, onClose }) {
  const queryClient = useQueryClient()
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const [editing, setEditing] = useState(null)
  const categoriesQuery = useQuery({ queryKey: adminKnowledgeKeys.categories, queryFn: getAdminKnowledgeCategories, enabled: open })
  const categories = categoriesQuery.data || []
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKnowledgeKeys.root })

  const stateMutation = useMutation({
    mutationFn: ({ category, active }) => setAdminKnowledgeCategoryActive(category.public_id, active, category.revision_token),
    onSuccess: () => {
      message.success('Đã cập nhật trạng thái chuyên mục.')
      refresh()
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })
  const reorderMutation = useMutation({
    mutationFn: reorderAdminKnowledgeCategories,
    onSuccess: () => {
      message.success('Đã cập nhật thứ tự chuyên mục.')
      refresh()
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })

  const move = (index, direction) => {
    const ids = categories.map((item) => item.public_id)
    ;[ids[index], ids[index + direction]] = [ids[index + direction], ids[index]]
    reorderMutation.mutate(ids)
  }
  const toggle = (category, active) => {
    if (active || !category.public_article_count) return stateMutation.mutate({ category, active })
    requestConfirmation({
      title: 'Ẩn chuyên mục',
      description: <>Bạn có chắc muốn ẩn <strong>{category.name}</strong>? {category.public_article_count} bài công khai sẽ không còn xuất hiện trong trung tâm trợ giúp.</>,
      confirmText: 'Ẩn chuyên mục',
      danger: true,
      cancelText: 'Giữ hiển thị',
      onConfirm: () => stateMutation.mutateAsync({ category, active }),
    })
  }

  return (
    <>
      <Sheet
        size="md"
        open={open}
        onClose={onClose}
        title="Quản lý chuyên mục"
        description="Sắp xếp cách người dùng khám phá nội dung và đặt chu kỳ rà soát mặc định."
      >
        <div className="grid gap-5">
          <KnowledgeCategoryForm editing={editing} onDone={() => setEditing(null)} />
          <QueryState
            query={categoriesQuery}
            empty={<EmptyState compact icon={<FolderOpenIcon />} title="Chưa có chuyên mục" />}
          >
            <ol aria-label="Danh sách chuyên mục" className="m-0 list-none divide-y divide-line border-t border-line p-0">
              {categories.map((category, index) => (
                <CategoryRow
                  key={category.public_id}
                  category={category}
                  index={index}
                  total={categories.length}
                  reordering={reorderMutation.isPending}
                  toggling={stateMutation.isPending}
                  onEdit={setEditing}
                  onMove={move}
                  onToggle={toggle}
                />
              ))}
            </ol>
          </QueryState>
        </div>
      </Sheet>
      {confirmationModal}
    </>
  )
}
