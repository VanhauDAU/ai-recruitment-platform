import { useMutation } from '@tanstack/react-query'
import { GitCompareIcon } from 'lucide-react'
import { useState } from 'react'
import {
  KNOWLEDGE_REVISION_STATUS,
  knowledgeErrorMessage,
  publishAdminKnowledgeRevision,
} from '@/entities/content/knowledgebase'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { message } from '@/shared/lib/toast'
import ConfirmAction from '@/shared/ui/confirm-action/ConfirmAction'
import { Badge, Button, Dialog, Timeline } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import useArticleSync from '../model/use-article-sync'

function RevisionText({ label, text }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-subtle p-3">
      <span className="text-xs font-semibold text-fg-muted">{label}</span>
      <pre className="mt-2 mb-0 max-h-[60dvh] overflow-auto whitespace-pre-wrap font-sans text-xs text-fg-muted">{text}</pre>
    </div>
  )
}

function CompareDialog({ draft, published }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size="sm" variant="ghost" icon={<GitCompareIcon aria-hidden />} onClick={() => setOpen(true)}>{m.admin_kb_compare()}</Button>
      <Dialog size="xl" open={open} onClose={() => setOpen(false)} title={m.admin_kb_compare_title()}>
        <div className="grid gap-3 md:grid-cols-2">
          <RevisionText label={`Đang công khai · r${published.number}`} text={published.body_plain_text} />
          <RevisionText label={`Bản nháp · r${draft.number}`} text={draft.body_plain_text} />
        </div>
      </Dialog>
    </>
  )
}

/** Lịch sử phiên bản: so sánh bản nháp với bản công khai và công khai lại một bản cũ. */
export default function KnowledgeRevisionHistory({ article, disabled }) {
  const sync = useArticleSync()
  const revisions = article.revisions || []
  const draft = revisions.find((item) => item.status === 'DRAFT')
  const published = revisions.find((item) => item.number === article.published_revision_number)
  const canRepublish = article.lifecycle_state === 'ACTIVE' && !disabled

  const republishMutation = useMutation({
    mutationFn: (number) => publishAdminKnowledgeRevision(article.public_id, {
      revision_number: number,
      revision_token: article.revision_token,
    }),
    onSuccess: (saved, number) => {
      sync(saved)
      message.success(`Đã công khai lại bản r${number}.`)
    },
    onError: (error) => message.error(knowledgeErrorMessage(error)),
  })

  if (!revisions.length) return null
  const items = revisions.map((revision) => {
    const live = revision.number === article.published_revision_number
    const status = live ? { label: 'Đang công khai', tone: 'success' } : { label: KNOWLEDGE_REVISION_STATUS[revision.status]?.label, tone: revision.status === 'DRAFT' ? 'info' : 'neutral' }
    const actor = revision.first_published_by || revision.created_by
    const republishable = canRepublish && revision.status === 'PUBLISHED' && !live
    return {
      key: revision.number,
      tone: status.tone,
      title: <>r{revision.number} <Badge tone={status.tone}>{status.label || revision.status}</Badge></>,
      time: [formatDateTime(revision.first_published_at || revision.updated_at), actor?.name].filter(Boolean).join(' · '),
      description: (revision.change_summary || republishable) && (
        <div className="grid justify-items-start gap-1.5">
          {revision.change_summary && <span>{revision.change_summary}</span>}
          {republishable && (
            <ConfirmAction
              cancelText="Hủy"
              confirmText="Công khai lại"
              description={`Trang trợ giúp sẽ hiển thị lại nội dung của bản r${revision.number}${draft ? '; bản nháp đang mở vẫn được giữ' : ''}.`}
              onConfirm={() => republishMutation.mutateAsync(revision.number)}
              title={`Công khai lại bản r${revision.number}`}
            >
              <Button size="sm" disabled={republishMutation.isPending}>Công khai lại</Button>
            </ConfirmAction>
          )}
        </div>
      ),
    }
  })

  return (
    <Panel title="Phiên bản" actions={draft && published && <CompareDialog draft={draft} published={published} />}>
      <div className="max-h-96 overflow-auto">
        <Timeline items={items} />
      </div>
    </Panel>
  )
}
