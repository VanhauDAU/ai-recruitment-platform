import { PencilLineIcon } from 'lucide-react'
import { knowledgeTypeLabel } from '@/entities/content/knowledgebase'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDate } from '@/shared/lib/format'
import { LinkButton, TextLink } from '@/shared/ui/core'
import { ReviewCell, StatusCell } from './KnowledgeListCells'

const articlePath = (article) => adminPath(`/tro-giup/${article.public_id}`)
const titleOf = (article) => article.title || m.admin_knowledge_list_no_title()

/** Cột bảng bài viết; mọi cột dữ liệu sort phía server theo field backend nhận. */
export const knowledgeColumns = () => [
  {
    key: 'title',
    title: m.admin_knowledge_list_col_article(),
    sortField: 'title',
    card: 'title',
    minWidth: 260,
    render: (article) => (
      <div className="min-w-0">
        <TextLink quiet to={articlePath(article)} className="font-medium">{titleOf(article)}</TextLink>
        <div className="mt-0.5 font-mono text-xs break-all text-fg-subtle">/{article.category?.slug}/{article.slug}</div>
      </div>
    ),
  },
  {
    key: 'category',
    title: m.admin_knowledge_list_col_category(),
    sortField: 'category',
    render: (article) => (
      <div>
        <div>{article.category?.name}</div>
        <div className="text-xs text-fg-subtle">{knowledgeTypeLabel(article.article_type)}</div>
      </div>
    ),
  },
  { key: 'status', title: m.admin_knowledge_list_col_status(), sortField: 'revision_status', render: (article) => <StatusCell article={article} /> },
  { key: 'review_due_at', hideBelow: 'md', title: m.admin_knowledge_list_col_review(), sortField: 'review_due_at', render: (article) => <ReviewCell due={article.review_due_at} /> },
  { key: 'updated_at', title: m.admin_knowledge_list_col_updated(), sortField: 'updated_at', render: (article) => formatDate(article.updated_at) },
  {
    key: 'actions',
    title: m.admin_knowledge_list_col_actions(),
    align: 'right',
    card: 'plain',
    render: (article) => (
      <LinkButton
        size="sm"
        variant="ghost"
        icon={<PencilLineIcon aria-hidden />}
        to={articlePath(article)}
        aria-label={m.admin_knowledge_list_edit_aria({ title: titleOf(article) })}
      >
        {m.admin_knowledge_list_edit()}
      </LinkButton>
    ),
  },
]

export const knowledgeExportColumns = () => [
  { key: 'public_id', label: m.admin_knowledge_list_csv_code() },
  { key: 'title', label: m.admin_knowledge_list_csv_title() },
  { label: m.admin_knowledge_list_col_category(), value: (row) => row.category?.name },
  { label: m.admin_knowledge_list_csv_type(), value: (row) => knowledgeTypeLabel(row.article_type) },
  { key: 'lifecycle_state', label: m.admin_knowledge_list_csv_lifecycle() },
  { label: m.admin_knowledge_list_csv_revision(), value: (row) => row.latest_revision?.status },
  { key: 'review_due_at', label: m.admin_knowledge_list_csv_review() },
  { key: 'updated_at', label: m.admin_knowledge_list_csv_updated() },
]
