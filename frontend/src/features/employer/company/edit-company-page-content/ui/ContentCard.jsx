import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { Alert, Badge, Button } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { CONTENT_STATUS, contentCardId, contentSubmitOutcome } from '../model/content-form'
import { useCompanyContentSubmit } from '../model/use-company-content-submit'

const NO_FILES = {}
const hasFiles = (files) => Boolean(files.logo || files.cover || files.gallery?.length)
const keepValues = (values) => values

/**
 * Một nhóm nội dung của trang công ty với form riêng: chỉ gửi các khoá của chính nhóm
 * đó. `direct` là lưu đăng ngay (hậu kiểm); không thì gửi duyệt. `toSubmission(values)`
 * trả `{ changes, files }`; `errorName(path)` dịch đường dẫn lỗi của API sang đường dẫn
 * trường của form (mặc định giữ nguyên); `afterSave(values)` là giá trị form sau khi lưu
 * (bỏ tệp đã tải lên). Lỗi không gắn được vào trường nào hiện ở đầu thẻ.
 */
export default function ContentCard({
  card,
  title,
  description,
  status = 'empty',
  reviewNote,
  direct = false,
  readOnly,
  defaultValues,
  toSubmission,
  errorName = (path) => path,
  afterSave = keepValues,
  children,
}) {
  const form = useAppForm({ defaultValues, mode: 'onChange' })
  const dirty = form.formState.isDirty
  useUnsavedChanges(dirty)
  const [cardError, setCardError] = useState('')
  const submit = useCompanyContentSubmit()
  const statusMeta = CONTENT_STATUS[status] || CONTENT_STATUS.empty
  const headingId = `${contentCardId(card)}-title`
  const actionLabel = direct ? m.employer_company_content_save() : m.employer_company_content_submit_review()
  const locked = readOnly || submit.isPending

  async function finish(values) {
    const { changes, files = NO_FILES } = toSubmission(values)
    if (!Object.keys(changes).length && !hasFiles(files)) {
      form.reset(values)
      message.info(m.employer_company_content_no_changes())
      return
    }
    setCardError('')
    try {
      await submit.mutateAsync({ changes, files })
      form.reset(afterSave(values))
      message.success(direct ? m.employer_company_content_saved_direct() : m.employer_company_content_saved_review())
    } catch (error) {
      const outcome = contentSubmitOutcome(error)
      if (outcome.kind !== 'invalid') {
        setCardError(outcome.message)
        return
      }
      const loose = []
      outcome.fields.forEach(({ name, errors }) => {
        const path = errorName(name).join('.')
        if (path && form.getValues(path) !== undefined) form.setError(path, { type: 'server', message: errors.join(' ') })
        else loose.push(...errors)
      })
      setCardError(loose.join(' ') || m.employer_company_content_check_fields())
    }
  }

  const notice = cardError
    ? <Alert tone="danger" title={cardError} />
    : status === 'changes_requested' && reviewNote && <Alert tone="warning" title={m.employer_company_content_review_note({ note: reviewNote })} />

  return (
    <section id={contentCardId(card)} aria-labelledby={headingId} className="scroll-mt-4">
      <FormProvider {...form}>
        <form noValidate onSubmit={form.handleSubmit(finish)}>
          <Panel
            as="div"
            title={<span id={headingId}>{title}</span>}
            actions={<Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
            footer={!readOnly && (
              <div className="flex justify-end">
                <Button type="submit" variant="primary" className="w-full sm:w-auto" disabled={!dirty} loading={submit.isPending} aria-label={`${actionLabel} ${title}`}>
                  {actionLabel}
                </Button>
              </div>
            )}
          >
            <div className="grid gap-4">
              {description && <p className="m-0 -mt-1 text-sm text-fg-muted">{description}</p>}
              {notice}
              {children({ form, locked })}
            </div>
          </Panel>
        </form>
      </FormProvider>
    </section>
  )
}
