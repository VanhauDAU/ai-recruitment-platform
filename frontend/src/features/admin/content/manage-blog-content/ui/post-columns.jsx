import { PencilIcon } from 'lucide-react'
import { blogStateTone } from '@/entities/content/blog'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { Badge, LinkButton, Progress } from '@/shared/ui/core'
import PostActionMenu from './PostActionMenu'
import { editPath } from '../model/post-status'
import PostCell from './PostCell'

export function postColumns({ onAction }) {
  return [
    { key: 'title', title: 'Bài viết', sortField: 'title', card: 'title', minWidth: 300, render: (post) => <PostCell post={post} /> },
    { key: 'category', title: 'Danh mục', sortField: 'category', render: (post) => post.category?.name || 'Chưa phân loại' },
    { key: 'author', title: 'Tác giả', sortField: 'author', render: (post) => post.author?.name || 'Không xác định' },
    {
      key: 'editorial_state',
      title: 'Trạng thái',
      sortField: 'editorial_state',
      render: (post) => <Badge tone={blogStateTone(post.editorial_state)}>{post.editorial_state_label}</Badge>,
    },
    {
      key: 'completeness',
      title: 'Hoàn thiện',
      sortField: 'completeness',
      width: 140,
      render: (post) => <Progress value={post.completeness?.score} showValue label={m.admin_blog_completeness_label()} />,
    },
    { key: 'view_count', title: 'Lượt xem', sortField: 'view_count', align: 'right', render: (post) => formatNumber(post.view_count || 0) },
    {
      key: 'updated_at',
      title: 'Cập nhật',
      sortField: 'updated_at',
      render: (post) => <span title={formatDateTime(post.updated_at)}>{formatDate(post.updated_at)}</span>,
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (post) => (
        <div className="flex justify-end gap-2">
          <LinkButton size="sm" variant="ghost" icon={<PencilIcon aria-hidden />} to={editPath(post)}>
            {post.allowed_actions?.includes('edit') ? 'Sửa' : 'Xem'}
          </LinkButton>
          <PostActionMenu posts={[post]} onAction={onAction} label="Trạng thái" ariaLabel={`Đổi trạng thái bài “${post.title}”`} />
        </div>
      ),
    },
  ]
}

export const POST_CSV_COLUMNS = [
  { key: 'public_id', label: 'Mã bài viết' },
  { key: 'title', label: 'Tiêu đề' },
  { label: 'Danh mục', value: (post) => post.category?.name },
  { label: 'Tác giả', value: (post) => post.author?.name },
  { key: 'editorial_state_label', label: 'Trạng thái' },
  { key: 'view_count', label: 'Lượt xem' },
  { key: 'updated_at', label: 'Cập nhật lúc' },
]
