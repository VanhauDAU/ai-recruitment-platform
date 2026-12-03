import { useMutation, useQueryClient } from '@tanstack/react-query'
import { EyeIcon, SaveIcon } from 'lucide-react'
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import {
  KnowledgeArticleContent,
  adminKnowledgeKeys,
  createAdminKnowledgeArticle,
  createAdminKnowledgeRevision,
  isKnowledgeConflict,
  knowledgeErrorMessage,
  updateAdminKnowledgeArticle,
  updateAdminKnowledgeRevision,
} from '@/entities/content/knowledgebase'
import { adminPath } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Sheet } from '@/shared/ui/core'
import { StickyActions } from '@/shared/ui/layout'
import {
  draftStorageKey,
  newKnowledgeEditorValues,
  revisionToEditorValues,
} from '../model/editor-model'
import { useLocalDraft } from '../model/use-local-draft'
import { KnowledgeMainFields, KnowledgeSettingsPanel } from './KnowledgeEditorFields'

const EDITOR_FIELDS = [...Object.keys(newKnowledgeEditorValues()), 'slug']

function isSameField(left, right) {
  return String(left ?? '') === String(right ?? '')
}

function editorNotice({ article, canEdit, conflict, draftRevision }) {
  if (conflict) {
    return {
      tone: 'warning',
      title: 'Nội dung trên máy chủ đã thay đổi · Bản cục bộ vẫn được giữ. Tải lại dữ liệu trước khi lưu để tránh ghi đè công việc của đồng đội.',
      action: <Button size="sm" onClick={() => window.location.reload()}>Tải lại</Button>,
    }
  }
  if (article && !canEdit) return { tone: 'warning', title: 'Bài viết đã lưu trữ. Khôi phục bài để tiếp tục chỉnh sửa.' }
  if (draftRevision && article?.published_revision_number) {
    return { tone: 'info', title: `Bạn đang sửa bản nháp r${draftRevision.number}. Bản công khai r${article.published_revision_number} giữ nguyên cho tới khi xuất bản.` }
  }
  return null
}

function Preview({ open, onClose, categories }) {
  const [title, body, categoryId] = useWatch({ name: ['title', 'body', 'category_public_id'] })
  return (
    <Sheet size="lg" open={open} title="Xem trước nội dung" onClose={onClose}>
      <article className="mx-auto max-w-3xl px-1 pb-10 pt-4">
        <span className="text-sm font-bold uppercase text-brand-strong">{categories.find((item) => item.public_id === categoryId)?.name || 'Trung tâm trợ giúp'}</span>
        <h1 className="mb-6 mt-3 text-3xl font-bold leading-tight text-fg">{title || 'Tiêu đề bài viết'}</h1>
        <KnowledgeArticleContent html={body} />
      </article>
    </Sheet>
  )
}

/**
 * Soạn nội dung FAQ/hướng dẫn. Bài đang công khai vẫn sửa trực tiếp: lần lưu đầu
 * tạo bản nháp mới, bản công khai giữ nguyên tới khi xuất bản (ADR-0024).
 * `ref.saveDraft()` cho widget lưu trước khi mở hộp thoại xuất bản; `aside` đặt dưới cột thiết lập.
 */
export default function KnowledgeRevisionEditor({ article, categories, onDirtyChange, aside, ref }) {
  const form = useAppForm({ defaultValues: newKnowledgeEditorValues() })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [previewOpen, setPreviewOpen] = useState(false)
  // Chưa lưu/xung đột gắn với phiên bản đang mở: bài đổi (lưu, xuất bản, hủy nháp) thì tự hết.
  const [dirtyFor, setDirtyFor] = useState(null)
  const [conflictFor, setConflictFor] = useState(null)
  const initialized = useRef('')
  const draftRevision = article?.revisions?.find((item) => item.status === 'DRAFT')
  const canEdit = !article || article.lifecycle_state !== 'ARCHIVED'
  const identity = article
    ? `${article.public_id}:${article.revision_token}:${draftRevision?.number || 'next'}`
    : `new:${categories?.[0]?.public_id || 'none'}`
  const dirty = dirtyFor === identity
  const conflict = conflictFor === identity
  const notice = editorNotice({ article, canEdit, conflict, draftRevision })
  const markEdited = useCallback(() => setDirtyFor(identity), [identity])
  const localDraft = useLocalDraft({
    form,
    enabled: canEdit,
    storageKey: draftStorageKey(article?.public_id),
    revisionToken: article?.revision_token || null,
    onEdit: markEdited,
  })

  useEffect(() => {
    if (initialized.current === identity) return
    const values = article ? revisionToEditorValues(article) : newKnowledgeEditorValues(categories)
    if (!values) return
    form.reset(values)
    initialized.current = identity
  }, [article, categories, form, identity])

  useEffect(() => {
    onDirtyChange?.(dirty)
    const warn = (event) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, onDirtyChange])

  const syncArticle = (saved) => {
    if (saved?.public_id) queryClient.setQueryData(adminKnowledgeKeys.article(saved.public_id), saved)
    queryClient.invalidateQueries({ queryKey: adminKnowledgeKeys.root })
    localDraft.clear()
    setDirtyFor(null)
    setConflictFor(null)
  }

  const saveMutation = useMutation({
    mutationFn: async (values) => {
      if (!article) return createAdminKnowledgeArticle({
        category_public_id: values.category_public_id,
        type: values.type,
        order: values.order || 0,
        title: values.title,
        body: values.body,
        source_reference: values.source_reference,
        seo_title: values.seo_title || '',
        seo_description: values.seo_description || '',
      })
      let current = article
      const metadataChanged = !isSameField(values.category_public_id, article.category?.public_id)
        || !isSameField(values.type, article.article_type)
        || !isSameField(values.slug, article.slug)
        || Number(values.order || 0) !== Number(article.order || 0)
      if (metadataChanged) {
        current = await updateAdminKnowledgeArticle(article.public_id, {
          category_public_id: values.category_public_id,
          type: values.type,
          slug: values.slug,
          order: values.order || 0,
          revision_token: current.revision_token,
        })
      }
      const content = {
        title: values.title,
        body: values.body,
        source_reference: values.source_reference,
        change_summary: values.change_summary || '',
        seo_title: values.seo_title || '',
        seo_description: values.seo_description || '',
        revision_token: current.revision_token,
      }
      return draftRevision
        ? updateAdminKnowledgeRevision(article.public_id, draftRevision.number, content)
        : createAdminKnowledgeRevision(article.public_id, content)
    },
    onSuccess: (saved) => {
      syncArticle(saved)
      if (!article) message.success('Đã tạo bài viết mới.')
      else if (draftRevision) message.success('Đã lưu bản nháp.')
      else message.success('Đã tạo bản nháp mới. Bản đang công khai chưa thay đổi cho tới khi xuất bản.')
      if (!article) navigate(adminPath(`/tro-giup/${saved.public_id}`), { replace: true })
    },
    onError: (error) => {
      if (isKnowledgeConflict(error)) setConflictFor(identity)
      if (!applyServerErrors(form, error, { fields: EDITOR_FIELDS }).length) {
        message.error(knowledgeErrorMessage(error, 'Không thể lưu bản nháp.'))
      }
    },
  })

  const saveDraft = async () => {
    if (!dirty) return article
    if (!(await form.trigger(undefined, { shouldFocus: true }))) {
      message.error('Vui lòng hoàn thiện các trường bắt buộc.')
      return null
    }
    try {
      return await saveMutation.mutateAsync(form.getValues())
    } catch {
      return null
    }
  }
  useImperativeHandle(ref, () => ({ saveDraft }))

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          saveDraft()
        }}
      >
        {notice && <Alert tone={notice.tone} title={notice.title} action={notice.action} />}
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid min-w-0 gap-4">
            <KnowledgeMainFields article={article} canEdit={canEdit} />
          </div>
          <aside className="grid min-w-0 gap-4">
            <KnowledgeSettingsPanel article={article} canEdit={canEdit} categories={categories || []} />
            {aside}
          </aside>
        </div>
        <StickyActions status={dirty ? 'Có thay đổi chưa lưu' : 'Đã đồng bộ với máy chủ'}>
          <Button icon={<EyeIcon aria-hidden />} onClick={() => setPreviewOpen(true)}>Xem trước</Button>
          {canEdit && (
            <Button type="submit" variant="primary" icon={<SaveIcon aria-hidden />} loading={saveMutation.isPending} disabled={!dirty || conflict}>
              {article ? 'Lưu bản nháp' : 'Tạo bài viết'}
            </Button>
          )}
        </StickyActions>
        <Preview open={previewOpen} onClose={() => setPreviewOpen(false)} categories={categories || []} />
      </form>
      {localDraft.confirmationModal}
    </FormProvider>
  )
}
