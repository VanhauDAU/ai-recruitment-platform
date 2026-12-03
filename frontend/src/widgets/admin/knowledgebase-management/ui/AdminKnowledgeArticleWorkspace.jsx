import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  adminKnowledgeKeys,
  getAdminKnowledgeArticle,
  getAdminKnowledgeCategories,
  knowledgeArticleState,
} from '@/entities/content/knowledgebase'
import { KnowledgeRevisionEditor } from '@/features/admin/content/edit-knowledge-revision'
import { KnowledgePublishActions, KnowledgeRevisionHistory } from '@/features/admin/content/publish-knowledge-article'
import { adminPath } from '@/shared/config/portals'
import { useSmartBack } from '@/shared/hooks/use-smart-back'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Badge, QueryState, SkeletonText } from '@/shared/ui/core'
import { PageHeader } from '@/shared/ui/layout'
import { knowledgeTone } from '../model/knowledge-list'

function ArticleWorkspace({ article }) {
  const back = useSmartBack(adminPath('/tro-giup'))
  const { confirmationModal, requestConfirmation } = useConfirmAction()
  const [dirty, setDirty] = useState(false)
  const editorRef = useRef(null)
  const categoriesQuery = useQuery({ queryKey: adminKnowledgeKeys.categories, queryFn: getAdminKnowledgeCategories })
  const goBack = () => {
    if (!dirty) return back()
    requestConfirmation({
      cancelText: 'Ở lại',
      confirmText: 'Rời khỏi trang',
      danger: true,
      description: 'Bạn có chắc muốn rời khỏi trang khi vẫn còn thay đổi chưa lưu? Bản khôi phục cục bộ sẽ được giữ để bạn có thể tiếp tục sau.',
      onConfirm: back,
      title: 'Rời khỏi trình soạn thảo',
    })
  }

  return (
    <>
      <PageHeader
        onBack={goBack}
        title={article?.title || 'Tạo nội dung trợ giúp mới'}
        badge={article
          ? knowledgeArticleState(article).map((tag) => <Badge key={tag.label} tone={knowledgeTone(tag.color)}>{tag.label}</Badge>)
          : <Badge>Bài mới</Badge>}
        description={article ? article.category.name : 'Khởi tạo FAQ hoặc hướng dẫn mới'}
        actions={article && (
          <KnowledgePublishActions article={article} dirty={dirty} prepare={() => editorRef.current?.saveDraft()} />
        )}
      />
      <KnowledgeRevisionEditor
        ref={editorRef}
        article={article}
        categories={categoriesQuery.data || []}
        onDirtyChange={setDirty}
        aside={article && <KnowledgeRevisionHistory article={article} disabled={dirty} />}
      />
      {confirmationModal}
    </>
  )
}

/** Trang soạn một FAQ/hướng dẫn: đầu trang có trạng thái và xuất bản, thân là trình soạn và lịch sử phiên bản. */
export default function AdminKnowledgeArticleWorkspace({ publicId }) {
  const articleQuery = useQuery({
    queryKey: adminKnowledgeKeys.article(publicId),
    queryFn: ({ signal }) => getAdminKnowledgeArticle(publicId, { signal }),
    enabled: Boolean(publicId),
  })
  if (!publicId) return <ArticleWorkspace />
  return (
    <QueryState
      query={articleQuery}
      skeleton={<SkeletonText lines={12} />}
      errorTitle="Không thể mở bài viết · Bài viết có thể đã bị xóa hoặc bạn không còn quyền truy cập."
      isEmpty={() => false}
    >
      {(article) => <ArticleWorkspace article={article} />}
    </QueryState>
  )
}
