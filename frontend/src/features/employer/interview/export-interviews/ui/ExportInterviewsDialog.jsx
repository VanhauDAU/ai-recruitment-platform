import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { FileSpreadsheetIcon, FileTextIcon } from 'lucide-react'
import { useMemo } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { ReviewerEmailInput } from '@/entities/application/application'
import { exportInterviews, exportInterviewsPdf, getInterviews, interviewKeys } from '@/entities/messaging/interview'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { emailProblem } from '@/shared/lib/email-input'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Button, Checkbox, DateRangePicker, Dialog, FormField, Segmented } from '@/shared/ui/core'
import HelpTip from '@/shared/ui/HelpTip'

const MAX_RANGE_DAYS = 91
const SCOPES = [
  { value: 'mine', label: m.interview_export_scope_mine },
  { value: 'company', label: m.interview_export_scope_company },
  { value: 'reviewer', label: m.interview_export_scope_reviewer },
]

/** Tham số chung cho xem trước và xuất: theo người chấm thì máy chủ lấy buổi cả công ty mà email đó giữ link. */
function exportParams(params, values) {
  const { member, scope: _scope, ...rest } = params
  const from = values.date_range?.from || params.date_from
  const next = { ...rest, date_from: from, date_to: values.date_range?.to || from }
  if (values.exclude_inactive) next.exclude_inactive = true
  if (values.scope === 'reviewer') return { ...next, scope: 'company', reviewer_email: values.reviewer_email.trim().toLowerCase() }
  return { ...next, scope: values.scope, ...(values.scope === 'company' && member ? { member } : {}) }
}

/**
 * Xuất lịch phỏng vấn A4 ngang (ADR-0045). Buổi tôi phụ trách / cả công ty ra bản điều phối (liên hệ ứng
 * viên chỉ ở buổi mình phụ trách); theo một người chấm ra bản cho họ, kèm link và QR sẵn có, cờ trùng giờ.
 */
export default function ExportInterviewsDialog({ params, count = 0, onClose }) {
  const form = useAppForm({
    defaultValues: {
      scope: params.scope === 'company' ? 'company' : 'mine',
      date_range: { from: params.date_from, to: params.date_to },
      exclude_inactive: true,
      reviewer_email: '',
    },
  })
  const [scope, dateRange, excludeInactive, reviewerEmail] = useWatch({
    control: form.control,
    name: ['scope', 'date_range', 'exclude_inactive', 'reviewer_email'],
  })
  const byReviewer = scope === 'reviewer'
  const emailReady = !byReviewer || !emailProblem(reviewerEmail)

  const previewParams = useMemo(
    () => exportParams(params, { scope, date_range: dateRange, exclude_inactive: excludeInactive, reviewer_email: reviewerEmail || '' }),
    [params, scope, dateRange, excludeInactive, reviewerEmail],
  )
  const previewQuery = useQuery({
    queryKey: interviewKeys.list(previewParams),
    queryFn: () => getInterviews(previewParams),
    enabled: emailReady,
    placeholderData: keepPreviousData,
  })
  const { matchCount, daysCount } = useMemo(() => {
    if (!previewQuery.data) return { matchCount: count, daysCount: count ? 1 : 0 }
    const days = new Set(previewQuery.data.map((item) => String(item.starts_at || '').slice(0, 10)).filter(Boolean))
    return { matchCount: previewQuery.data.length, daysCount: days.size }
  }, [previewQuery.data, count])

  const mutation = useMutation({
    mutationFn: ({ fileType, values }) => {
      const payload = exportParams(params, values)
      return fileType === 'pdf' ? exportInterviewsPdf(payload) : exportInterviews(payload)
    },
    onSuccess: (blob, { fileType, values }) => {
      const { date_from: from, date_to: to } = exportParams(params, values)
      triggerBlobDownload(blob, `lich-phong-van-${from}-${to}.${fileType}`)
      toast.success(m.interview_export_done(), toastSoundOptions('exportDone'))
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.interview_export_failed()))
    },
  })

  const empty = emailReady && !previewQuery.isPending && matchCount === 0
  const pendingType = mutation.isPending ? mutation.variables?.fileType : null
  const download = (fileType) => form.handleSubmit((values) => mutation.mutate({ fileType, values }))
  const footerText = !emailReady
    ? m.interview_export_reviewer_pending()
    : empty ? m.interview_export_empty() : m.interview_export_count_summary({ count: matchCount, days: daysCount })

  return (
    <Dialog
      open
      size="md"
      dismissible={!mutation.isPending}
      onClose={onClose}
      title={m.interview_export_title()}
      description={m.interview_export_summary()}
      footerStart={<span className={empty ? 'text-xs font-medium text-danger' : 'text-xs text-fg-muted'}>{footerText}</span>}
      footer={(
        <>
          <Button
            icon={<FileSpreadsheetIcon aria-hidden />}
            loading={pendingType === 'xlsx'}
            disabled={empty || mutation.isPending}
            onClick={download('xlsx')}
          >
            {m.interview_export_download()}
          </Button>
          <Button
            variant="primary"
            icon={<FileTextIcon aria-hidden />}
            loading={pendingType === 'pdf'}
            disabled={empty || mutation.isPending}
            onClick={download('pdf')}
          >
            {m.interview_export_download_pdf()}
          </Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-4" onSubmit={(event) => event.preventDefault()}>
          <FormField name="scope" label={<>{m.interview_export_scope()}<HelpTip>{m.interview_export_scope_help()}</HelpTip></>}>
            <Segmented block size="sm" options={SCOPES.map((item) => ({ value: item.value, label: item.label() }))} />
          </FormField>

          {byReviewer && (
            <FormField
              name="reviewer_email"
              label={m.interview_export_reviewer_email()}
              description={m.interview_export_reviewer_email_help()}
              required
              rules={{
                validate: (value) => {
                  const problem = value.trim() ? emailProblem(value) : 'required'
                  if (problem === 'required') return m.interview_reviewer_email_required()
                  if (problem === 'invalid') return m.interview_invite_email_invalid()
                  return !problem || `${m.interview_reviewer_email_typo()} ${problem}?`
                },
              }}
            >
              <ReviewerEmailInput type="email" placeholder="email@congty.vn" />
            </FormField>
          )}

          <div className="flex flex-col gap-2">
            <FormField name="date_range" label={m.interview_export_date_range()}>
              <DateRangePicker maxDays={MAX_RANGE_DAYS} />
            </FormField>
            <FormField name="exclude_inactive" valueProp="checked">
              <Checkbox>{m.interview_export_exclude_inactive()}</Checkbox>
            </FormField>
          </div>
        </form>
      </FormProvider>
    </Dialog>
  )
}
