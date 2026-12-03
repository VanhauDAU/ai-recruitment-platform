import { Link } from 'react-router'
import { KNOWLEDGE_ROOT } from '@/entities/content/knowledgebase'
import { Button, ResultState, SkeletonBlock } from '@/shared/ui/core'

export function KnowledgeLoading() {
  return (
    <div className="knowledge-state knowledge-state--loading" aria-label="Đang tải nội dung trợ giúp">
      <SkeletonBlock rows={2} />
      <SkeletonBlock rows={5} />
      <SkeletonBlock rows={5} />
    </div>
  )
}

export function KnowledgeError({ onRetry }) {
  return (
    <div className="knowledge-state">
      <ResultState
        status="error"
        title="Chưa tải được trung tâm trợ giúp"
        description="Kết nối có thể đang gián đoạn. Nội dung và lựa chọn của bạn vẫn được giữ nguyên."
        action={<Button variant="primary" onClick={onRetry}>Thử lại</Button>}
      />
    </div>
  )
}

export function KnowledgeNotFound({ title = 'Không tìm thấy nội dung trợ giúp' }) {
  return (
    <div className="knowledge-state">
      <ResultState
        status="404"
        title={title}
        description="Nội dung có thể đã được di chuyển, lưu trữ hoặc chưa được công khai."
        action={<Link to={KNOWLEDGE_ROOT} className="knowledge-primary-link">Về trung tâm trợ giúp</Link>}
      />
    </div>
  )
}
