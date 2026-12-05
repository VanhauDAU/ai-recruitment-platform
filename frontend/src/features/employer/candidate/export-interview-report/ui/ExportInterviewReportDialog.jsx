import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { FileSpreadsheetIcon, FileTextIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  exportInterviewReportPdf,
  exportInterviewReportXlsx,
  previewInterviewReport,
} from '@/entities/application/application'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toastSoundOptions } from '@/shared/lib/sound-effects'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Checkbox, Dialog } from '@/shared/ui/core'
import ReportFilterFields from './ReportFilterFields'

function buildPayload({
  publicIds,
  baseFilters,
  campaign,
  job,
  status,
  ordering,
  dateRange,
  dateField,
  onlyWithActivity,
  includePrivateNotes,
  includeCancelledRounds,
}) {
  const payload = {
    include_private_notes: includePrivateNotes,
    include_cancelled_rounds: includeCancelledRounds,
  }
  if (publicIds?.length) {
    payload.public_ids = publicIds
    return payload
  }
  const next = {
    ...payload,
    ...(baseFilters || {}),
    ordering: ordering || 'newest',
    only_with_activity: onlyWithActivity,
  }
  if (campaign) next.campaign = campaign
  else delete next.campaign
  if (job) next.job = job
  else delete next.job
  if (status) next.status = status
  else delete next.status
  if (dateRange?.from) {
    next.date_from = dateRange.from
    next.date_to = dateRange.to || dateRange.from
    next.date_field = dateField
  }
  return next
}

function PreviewMetrics({ preview, isPending, empty }) {
  if (isPending && !preview) {
    return (
      <div className="rounded-lg border border-line bg-subtle px-3 py-2.5 text-xs text-fg-muted">
        {m.interview_report_preview_loading()}
      </div>
    )
  }
  if (empty) {
    return <Alert tone="danger" title={m.interview_report_preview_empty()} />
  }
  if (!preview) return null
  const items = [
    { label: m.interview_report_stat_candidates(), value: preview.applications_count },
    { label: m.interview_report_stat_rounds(), value: preview.interviews_count },
    { label: m.interview_report_stat_reviews(), value: preview.reviews_count },
  ]
  return (
    <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-subtle">
      {items.map((item) => (
        <div key={item.label} className="px-3 py-2 text-center">
          <div className="text-base font-semibold tabular-nums text-fg">{item.value}</div>
          <div className="text-[11.5px] text-fg-subtle">{item.label}</div>
        </div>
      ))}
    </div>
  )
}

export default function ExportInterviewReportDialog({
  publicIds = [],
  candidateName = '',
  filters = {},
  ordering: initialOrdering = 'newest',
  initialDateRange = null,
  onClose,
}) {
  const isSingle = publicIds.length === 1
  const isSelected = publicIds.length > 1
  const isFilteredList = publicIds.length === 0

  const [campaign, setCampaign] = useState(filters.campaign || '')
  const [job, setJob] = useState(filters.job || '')
  const [status, setStatus] = useState(filters.status || '')
  const [ordering, setOrdering] = useState(initialOrdering || 'newest')
  const [dateRange, setDateRange] = useState(
    initialDateRange?.from ? { from: initialDateRange.from, to: initialDateRange.to || initialDateRange.from } : null,
  )
  const [dateField, setDateField] = useState('interview')
  const [onlyWithActivity, setOnlyWithActivity] = useState(isFilteredList)
  const [includePrivateNotes, setIncludePrivateNotes] = useState(true)
  const [includeCancelledRounds, setIncludeCancelledRounds] = useState(true)

  const payload = useMemo(
    () => buildPayload({
      publicIds,
      baseFilters: filters,
      campaign,
      job,
      status,
      ordering,
      dateRange,
      dateField,
      onlyWithActivity,
      includePrivateNotes,
      includeCancelledRounds,
    }),
    [
      publicIds,
      filters,
      campaign,
      job,
      status,
      ordering,
      dateRange,
      dateField,
      onlyWithActivity,
      includePrivateNotes,
      includeCancelledRounds,
    ],
  )

  const previewQuery = useQuery({
    queryKey: ['applications', 'interview-report-preview', payload],
    queryFn: () => previewInterviewReport(payload),
    placeholderData: keepPreviousData,
  })

  const mutation = useMutation({
    mutationFn: (fileType) => (
      fileType === 'pdf'
        ? exportInterviewReportPdf(payload)
        : exportInterviewReportXlsx(payload)
    ),
    onSuccess: ({ blob, filename }) => {
      triggerBlobDownload(blob, filename)
      toast.success(m.interview_report_done(), toastSoundOptions('exportDone'))
      onClose()
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, m.interview_report_failed()))
    },
  })

  const preview = previewQuery.data
  const empty = !previewQuery.isPending && preview && preview.applications_count === 0
  const pendingType = mutation.isPending ? mutation.variables : null

  let scopeText = m.interview_report_scope_filtered()
  if (isSingle) scopeText = m.interview_report_scope_one({ name: candidateName || publicIds[0] })
  else if (isSelected) scopeText = m.interview_report_scope_selected({ count: publicIds.length })

  const resetFilters = () => {
    setCampaign('')
    setJob('')
    setStatus('')
    setOrdering('newest')
    setDateRange(null)
    setDateField('interview')
  }

  return (
    <Dialog
      open
      size="lg"
      dismissible={!mutation.isPending}
      onClose={onClose}
      title={m.interview_report_title()}
      description={m.interview_report_description()}
      footerStart={<span className="text-xs text-fg-muted">{m.interview_report_pdf_hint()}</span>}
      footer={(
        <>
          <Button
            icon={<FileSpreadsheetIcon aria-hidden />}
            loading={pendingType === 'xlsx'}
            disabled={empty || mutation.isPending}
            onClick={() => mutation.mutate('xlsx')}
          >
            {m.interview_report_download_xlsx()}
          </Button>
          <Button
            variant="primary"
            icon={<FileTextIcon aria-hidden />}
            loading={pendingType === 'pdf'}
            disabled={empty || mutation.isPending}
            onClick={() => mutation.mutate('pdf')}
          >
            {m.interview_report_download_pdf()}
          </Button>
        </>
      )}
    >
      <div className="flex flex-col gap-4">
        {!isFilteredList && (
          <p className="m-0 rounded-lg border border-line bg-subtle px-3 py-2 text-[13px] font-medium text-fg">
            {scopeText}
          </p>
        )}

        {isFilteredList && (
          <ReportFilterFields
            campaign={campaign}
            job={job}
            status={status}
            ordering={ordering}
            dateRange={dateRange}
            dateField={dateField}
            onCampaignChange={(value) => {
              setCampaign(value)
              setJob('')
            }}
            onJobChange={setJob}
            onStatusChange={setStatus}
            onOrderingChange={setOrdering}
            onDateRangeChange={setDateRange}
            onDateFieldChange={setDateField}
            onReset={resetFilters}
          />
        )}

        <section className="flex flex-col gap-2.5 border-t border-line pt-3">
          <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            {m.interview_report_section_options()}
          </h3>
          {isFilteredList && (
            <Checkbox
              checked={onlyWithActivity}
              onChange={(checked) => setOnlyWithActivity(Boolean(checked))}
            >
              {m.interview_report_only_with_activity()}
            </Checkbox>
          )}
          <Checkbox
            checked={includePrivateNotes}
            description={m.interview_report_private_notes_hint()}
            onChange={(checked) => setIncludePrivateNotes(Boolean(checked))}
          >
            {m.interview_report_include_private_notes()}
          </Checkbox>
          <Checkbox
            checked={includeCancelledRounds}
            onChange={(checked) => setIncludeCancelledRounds(Boolean(checked))}
          >
            {m.interview_report_include_cancelled()}
          </Checkbox>
        </section>

        <PreviewMetrics preview={preview} isPending={previewQuery.isPending} empty={empty} />

        {preview?.truncated && (
          <Alert
            tone="warning"
            title={m.interview_report_preview_truncated({
              limit: preview.limit,
              total: preview.total_matched,
            })}
          />
        )}
      </div>
    </Dialog>
  )
}
