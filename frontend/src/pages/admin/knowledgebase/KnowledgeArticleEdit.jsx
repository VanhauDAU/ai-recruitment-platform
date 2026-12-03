import { useParams } from 'react-router'
import { Page } from '@/shared/ui/layout'
import { AdminKnowledgeArticleWorkspace } from '@/widgets/admin/knowledgebase-management'

export default function AdminKnowledgeArticleEdit() {
  const { publicId } = useParams()
  return (
    <Page width="wide">
      <AdminKnowledgeArticleWorkspace key={publicId} publicId={publicId} />
    </Page>
  )
}
