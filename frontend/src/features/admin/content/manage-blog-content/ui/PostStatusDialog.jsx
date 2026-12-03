import { ArrowRightIcon } from 'lucide-react'
import { blogStateTone } from '@/entities/content/blog'
import { m } from '@/shared/config/i18n'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import { Badge } from '@/shared/ui/core'

/** Hộp xác nhận đổi trạng thái: trạng thái hiện tại → đích, danh sách bài khi đổi hàng loạt, lý do khi ẩn bài. */
export default function PostStatusDialog({ statusAction }) {
  const { form, pending, close, submit, loading } = statusAction
  const posts = pending?.posts || []
  const action = pending?.action
  const single = posts.length === 1 ? posts[0] : null

  return (
    <ActionDialog
      open={Boolean(pending)}
      form={form}
      title={action?.confirmTitle}
      target={single ? single.title : m.admin_blog_status_selected({ count: posts.length })}
      submitLabel={action?.confirmText}
      tone={action?.danger ? 'danger' : 'default'}
      loading={loading}
      onCancel={close}
      onSubmit={submit}
    >
      {action && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={single ? blogStateTone(single.editorial_state) : 'neutral'}>
              {single ? single.editorial_state_label : m.admin_blog_status_mixed()}
            </Badge>
            <ArrowRightIcon aria-hidden className="size-4 text-fg-faint" />
            <Badge tone={action.danger ? 'danger' : 'success'}>{action.targetLabel}</Badge>
          </div>
          {!single && (
            <ul className="max-h-36 list-disc space-y-1 overflow-y-auto pl-5 text-sm text-fg-muted">
              {posts.map((post) => <li key={post.public_id}>{post.title}</li>)}
            </ul>
          )}
          <p className="text-sm text-fg-muted">{action.description}</p>
          {action.noteRequired && <ReasonField maxLength={1000} placeholder={m.admin_blog_status_reason_placeholder()} />}
        </>
      )}
    </ActionDialog>
  )
}
