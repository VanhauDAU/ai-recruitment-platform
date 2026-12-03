import { KNOWLEDGE_LIFECYCLE_STATUS, knowledgeLatestStatus } from '@/entities/content/knowledgebase'
import { m } from '@/shared/config/i18n'
import { formatDate } from '@/shared/lib/format'
import { StatusDot } from '@/shared/ui/core'
import { isReviewOverdue, knowledgeTone } from '../model/knowledge-list'

export function ReviewCell({ due }) {
  if (!due) return <span className="text-fg-subtle">{m.admin_knowledge_list_no_review()}</span>
  const overdue = isReviewOverdue(due)
  return (
    <div className={overdue ? 'text-danger' : undefined}>
      <div>{formatDate(due)}</div>
      {overdue && <div className="text-xs">{m.admin_knowledge_list_review_overdue()}</div>}
    </div>
  )
}

export function StatusCell({ article }) {
  const revision = knowledgeLatestStatus(article)
  const lifecycle = KNOWLEDGE_LIFECYCLE_STATUS[article.lifecycle_state]
  return (
    <div className="flex flex-col gap-1">
      <StatusDot tone={knowledgeTone(revision?.color)}>{revision?.label || m.admin_knowledge_list_no_revision()}</StatusDot>
      {/* Đang hoạt động là mặc định; chỉ bài đã lưu trữ mới ghi ra. */}
      {article.lifecycle_state !== 'ACTIVE' && lifecycle && <StatusDot tone={knowledgeTone(lifecycle.color)}>{lifecycle.label}</StatusDot>}
    </div>
  )
}
