import { useQuery } from '@tanstack/react-query'
import { RotateCcwIcon, XIcon } from 'lucide-react'
import { useMemo } from 'react'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import { EmployerJobSelect } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, DateRangePicker, Field, IconButton, Segmented, Select } from '@/shared/ui/core'

const STATUS_OPTIONS = [
  { value: '', label: m.interview_report_filter_status_all },
  { value: 'open', label: m.interview_pick_status_open },
  { value: 'interviewed', label: m.interview_report_filter_status_interviewed },
  { value: 'shortlisted', label: m.interview_report_filter_status_shortlisted },
  { value: 'accepted', label: m.interview_report_filter_status_accepted },
  { value: 'rejected', label: m.interview_report_filter_status_rejected },
  { value: 'closed', label: m.interview_report_filter_status_closed },
]

const SORT_OPTIONS = [
  { value: 'newest', label: m.interview_pick_sort_newest },
  { value: 'oldest', label: m.interview_pick_sort_oldest },
  { value: 'ai_match', label: m.interview_pick_sort_ai },
  { value: 'candidate', label: m.interview_pick_sort_name },
]

const DATE_FIELD_OPTIONS = [
  { value: 'interview', label: m.interview_report_date_by_interview },
  { value: 'applied', label: m.interview_report_date_by_applied },
]

export default function ReportFilterFields({
  campaign,
  job,
  status,
  ordering,
  dateRange,
  dateField,
  onCampaignChange,
  onJobChange,
  onStatusChange,
  onOrderingChange,
  onDateRangeChange,
  onDateFieldChange,
  onReset,
}) {
  const campaignsQuery = useQuery({
    queryKey: campaignKeys.options,
    queryFn: getCampaignOptions,
    staleTime: 60_000,
  })
  const campaignOptions = useMemo(
    () => (Array.isArray(campaignsQuery.data) ? campaignsQuery.data : []).map((item) => ({ value: item.public_id, label: item.name })),
    [campaignsQuery.data],
  )
  const hasFilters = Boolean(campaign || job || status || dateRange?.from || ordering !== 'newest')

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          {m.interview_report_section_scope()}
        </h3>
        {hasFilters && (
          <Button size="sm" variant="ghost" icon={<RotateCcwIcon aria-hidden />} onClick={onReset}>
            {m.interview_report_reset_filters()}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={m.interview_pick_campaign()}>
          <Combobox
            aria-label={m.interview_pick_campaign()}
            placeholder={m.interview_pick_all_campaigns()}
            loading={campaignsQuery.isPending}
            options={campaignOptions}
            value={campaign}
            onChange={onCampaignChange}
          />
        </Field>
        <Field label={m.interview_pick_job()}>
          <EmployerJobSelect
            aria-label={m.interview_pick_job()}
            placeholder={m.interview_pick_all_jobs()}
            params={campaign ? { campaign } : undefined}
            value={job}
            onChange={onJobChange}
          />
        </Field>
        <Field label={m.interview_pick_status()}>
          <Select
            aria-label={m.interview_pick_status()}
            options={STATUS_OPTIONS.map((item) => ({ value: item.value, label: item.label() }))}
            value={status}
            onChange={onStatusChange}
          />
        </Field>
        <Field label={m.interview_pick_sort()}>
          <Select
            aria-label={m.interview_pick_sort()}
            options={SORT_OPTIONS.map((item) => ({ value: item.value, label: item.label() }))}
            value={ordering}
            onChange={onOrderingChange}
          />
        </Field>
        <Field
          label={m.interview_report_date_range()}
          description={dateRange?.from
            ? (dateField === 'applied' ? m.interview_report_date_hint_applied() : m.interview_report_date_hint_interview())
            : undefined}
          className="sm:col-span-2"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <div className="min-w-0 flex-1">
                <DateRangePicker
                  aria-label={m.interview_report_date_range()}
                  value={dateRange || undefined}
                  placeholder={m.interview_report_date_placeholder()}
                  onChange={({ from, to }) => onDateRangeChange(from ? { from, to: to || from } : null)}
                />
              </div>
              {dateRange?.from && (
                <IconButton
                  size="sm"
                  variant="ghost"
                  label={m.interview_report_date_clear()}
                  onClick={() => onDateRangeChange(null)}
                >
                  <XIcon aria-hidden />
                </IconButton>
              )}
            </div>
            {dateRange?.from && (
              <Segmented
                aria-label={m.interview_report_date_range()}
                value={dateField}
                onChange={onDateFieldChange}
                options={DATE_FIELD_OPTIONS.map((item) => ({ value: item.value, label: item.label() }))}
              />
            )}
          </div>
        </Field>
      </div>
    </section>
  )
}
