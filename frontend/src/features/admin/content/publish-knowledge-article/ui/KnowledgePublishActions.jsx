import { useMutation } from '@tanstack/react-query'
import { ArchiveIcon, RocketIcon, Trash2Icon, Undo2Icon } from 'lucide-react'
import { useState } from 'react'
import {
  discardAdminKnowledgeDraft,
  knowledgeErrorMessage,
  publishAdminKnowledgeRevision,
  runAdminKnowledgeArticleLifecycle,
} from '@/entities/content/knowledgebase'
import { message } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Button, DatePicker, Dialog, Field, parseDateKey, toDateKey } from '@/shared/ui/core'
import useArticleSync from '../model/use-article-sync'

const findDraft = (article) => article?.revisions?.find((item) => item.status === 'DRAFT')
const reviewInterval = (article) => article?.category?.review_interval_days || 180
function dateKeyAfter(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toDateKey(date)
}

function PublishDialog({ target, onClose, onPublished }) {
  const [reviewDueAt, setReviewDueAt] = useState(() => dateKeyAfter(reviewInterval(target.article)))
  const publishMutation = useMutation({
    mutationFn: () => publishAdminKnowledgeRevision(target.article.public_id, {
      revision_number: target.draft.number,
      revision_token: target.article.revision_token,
      ...(reviewDueAt ? { review_due_at: parseDateKey(reviewDueAt).toISOString() } : {}),
    }),
    onSuccess: (saved) => {
      onPublished(saved)
      message.success('Đã xuất bản nội dung lên trung tâm trợ giúp.')
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })
  const replaced = target.article.published_revision_number
  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!publishMutation.isPending}
      title={`Xuất bản bản nháp r${target.draft.number}`}
      footer={(
        <>
          <Button onClick={onClose} disabled={publishMutation.isPending}>Hủy</Button>
          <Button variant="primary" loading={publishMutation.isPending} onClick={() => publishMutation.mutate()}>Xuất bản ngay</Button>
        </>
      )}
    >
      <div className="grid gap-4">
        <p className="m-0 text-fg-muted">
          {replaced
            ? `Bản r${target.draft.number} sẽ thay bản đang công khai r${replaced}.`
            : 'Bài viết sẽ hiển thị công khai ngay sau khi xuất bản.'}
          {' '}Đặt ngày rà soát để tránh hướng dẫn lỗi thời.
        </p>
        <Field label="Ngày cần rà soát lại">
          <DatePicker value={reviewDueAt} min={dateKeyAfter(1)} max={dateKeyAfter(reviewInterval(target.article))} onChange={setReviewDueAt} />
        </Field>
      </div>
    </Dialog>
  )
}

/**
 * Nháp → Xuất bản (ADR-0024). `prepare()` lưu nội dung đang sửa và trả về bài mới
 * nhất (hoặc null nếu chưa hợp lệ) để luôn xuất bản đúng bản người dùng đang thấy.
 */
export default function KnowledgePublishActions({ article, dirty, prepare }) {
  const sync = useArticleSync()
  const [target, setTarget] = useState(null)
  const [preparing, setPreparing] = useState(false)
  const draft = findDraft(article)
  const active = article?.lifecycle_state === 'ACTIVE'

  const discardMutation = useMutation({
    mutationFn: () => discardAdminKnowledgeDraft(article.public_id, draft.number, article.revision_token),
    onSuccess: (saved) => {
      sync(saved)
      message.success('Đã hủy bản nháp. Bài giữ nguyên bản đang công khai.')
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })
  const lifecycleMutation = useMutation({
    mutationFn: (action) => runAdminKnowledgeArticleLifecycle(article.public_id, action, article.revision_token),
    onSuccess: (saved, action) => {
      sync(saved)
      message.success(action === 'archive' ? 'Đã lưu trữ bài viết.' : 'Đã khôi phục bài viết.')
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })

  const openPublish = async () => {
    setPreparing(true)
    const latest = await prepare()
    setPreparing(false)
    const latestDraft = findDraft(latest)
    if (latestDraft) setTarget({ article: latest, draft: latestDraft })
  }

  return (
    <>
      {draft && article.published_revision_number && (
        <ConfirmAction
          cancelText="Giữ bản nháp"
          confirmText="Hủy bản nháp"
          danger
          description={`Bản nháp r${draft.number} và mọi thay đổi chưa lưu sẽ bị xóa. Bài tiếp tục hiển thị bản r${article.published_revision_number}.`}
          onConfirm={() => discardMutation.mutateAsync()}
          title="Hủy bản nháp"
        >
          <Button icon={<Trash2Icon aria-hidden />} disabled={discardMutation.isPending}>Hủy bản nháp</Button>
        </ConfirmAction>
      )}
      {active ? (
        <ConfirmAction
          cancelText="Hủy"
          confirmText="Lưu trữ"
          danger
          description={(
            <>
              Bạn có chắc muốn lưu trữ <strong>{article.title}</strong>?
              {' '}
              {article.published_revision_number
                ? 'Bài viết sẽ biến mất khỏi trung tâm trợ giúp công khai.'
                : 'Bài nháp sẽ được chuyển vào kho lưu trữ.'}
            </>
          )}
          onConfirm={() => lifecycleMutation.mutateAsync('archive')}
          title="Lưu trữ bài viết"
        >
          <Button danger variant="ghost" icon={<ArchiveIcon aria-hidden />} disabled={dirty || lifecycleMutation.isPending}>
            Lưu trữ
          </Button>
        </ConfirmAction>
      ) : (
        <Button icon={<Undo2Icon aria-hidden />} loading={lifecycleMutation.isPending} onClick={() => lifecycleMutation.mutate('restore')}>Khôi phục</Button>
      )}
      {active && (draft || dirty) && (
        <Button variant="primary" icon={<RocketIcon aria-hidden />} loading={preparing} onClick={openPublish}>
          {draft ? `Xuất bản r${draft.number}` : 'Lưu & xuất bản'}
        </Button>
      )}
      {target && (
        <PublishDialog
          target={target}
          onClose={() => setTarget(null)}
          onPublished={(saved) => {
            sync(saved)
            setTarget(null)
          }}
        />
      )}
    </>
  )
}
