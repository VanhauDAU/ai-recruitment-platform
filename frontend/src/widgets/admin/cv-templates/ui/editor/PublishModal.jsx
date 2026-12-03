import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheckIcon, CircleXIcon, FileTextIcon } from 'lucide-react'
import { useState } from 'react'
import { adminCvKeys, downloadAdminTemplateTestPdf, getAdminTemplateTestPdf, requestAdminTemplateTestPdf } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, Dialog, LoadingState, SkeletonText } from '@/shared/ui/core'

// Mục chưa đạt → sửa ở đâu trên trang chỉnh sửa.
const FIX_HINTS = {
  names: m.admin_cv_fix_names,
  colors: m.admin_cv_fix_colors,
  identity: m.admin_cv_fix_identity,
  core_sections: m.admin_cv_fix_core_sections,
}

const TEST_PDF_TIMEOUT_MS = 90_000

// PDF thử chạy trong worker; xong thì mục "PDF thử" của checklist tự đạt. Worker
// không trả lời quá lâu thì coi như lỗi để admin bấm thử lại.
function TestPdfButton({ template, draft, onReady }) {
  const [pdfJob, setPdfJob] = useState(null)
  const token = pdfJob?.token
  const job = useQuery({
    queryKey: adminCvKeys.testPdf(token),
    queryFn: async () => {
      const result = await getAdminTemplateTestPdf(token)
      if (result.status === 'ready') onReady()
      if (result.status === 'pending' && Date.now() - pdfJob.startedAt > TEST_PDF_TIMEOUT_MS) return { status: 'failed' }
      return result
    },
    enabled: Boolean(token),
    refetchInterval: (query) => (query.state.data?.status === 'pending' || !query.state.data ? 1500 : false),
  })
  const request = useMutation({
    mutationFn: () => requestAdminTemplateTestPdf(template.public_id, draft.id, { locale: 'vi-VN' }),
    onSuccess: (result) => setPdfJob({ token: result.token, startedAt: Date.now() }),
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_cv_test_pdf_failed())),
  })
  const open = async () => globalThis.open(URL.createObjectURL(await downloadAdminTemplateTestPdf(token)), '_blank', 'noopener')
  const status = job.data?.status
  if (status === 'ready') {
    return <Button size="sm" variant="link" icon={<FileTextIcon aria-hidden />} onClick={open}>{m.admin_cv_test_pdf_open()}</Button>
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Button size="sm" icon={<FileTextIcon aria-hidden />} loading={request.isPending || (Boolean(token) && status !== 'failed')} onClick={() => request.mutate()}>
        {m.admin_cv_test_pdf()}
      </Button>
      {status === 'failed' && <span className="text-xs text-danger">{m.admin_cv_test_pdf_retry()}</span>}
    </span>
  )
}

function Checklist({ items, template, draft, onReady }) {
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {items.map((item) => (
        <li key={item.key} className="flex items-start gap-2.5 px-3 py-2.5 text-sm">
          {item.ok
            ? <CircleCheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
            : <CircleXIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" />}
          <span className="min-w-0 flex-1">
            <span className={item.ok ? 'text-fg-muted' : 'font-medium text-fg'}>{item.label}</span>
            {!item.ok && FIX_HINTS[item.key] && <span className="block text-xs text-fg-muted">{FIX_HINTS[item.key]()}</span>}
          </span>
          {item.key === 'test_pdf' && draft && <TestPdfButton template={template} draft={draft} onReady={onReady} />}
        </li>
      ))}
    </ul>
  )
}

/** Xuất bản bản nháp: checklist điều kiện (kèm chỗ sửa), PDF thử, rồi mới cho xuất bản. */
export default function PublishModal({ open, onClose, template, draft, checklist, publishing, onPublish }) {
  const queryClient = useQueryClient()
  const items = checklist?.items || []
  const ready = items.length > 0 && items.every((item) => item.ok)
  const refreshChecklist = () => queryClient.invalidateQueries({ queryKey: adminCvKeys.checklists(template.public_id) })
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={m.admin_cv_publish_title({ version: draft?.version_number ?? '' })}
      dismissible={!publishing}
      footer={(
        <>
          <Button onClick={onClose}>{m.admin_cv_publish_later()}</Button>
          <Button variant="primary" disabled={!ready} loading={publishing} onClick={onPublish}>{m.admin_cv_publish()}</Button>
        </>
      )}
    >
      {checklist
        ? (
            <div className="grid gap-3">
              <Checklist items={items} template={template} draft={draft} onReady={refreshChecklist} />
              {template.current_published_version_id && <p className="text-xs text-fg-muted">{m.admin_cv_publish_keeps_old()}</p>}
            </div>
          )
        : <LoadingState delay={600} fallback={<SkeletonText lines={4} />} />}
    </Dialog>
  )
}
