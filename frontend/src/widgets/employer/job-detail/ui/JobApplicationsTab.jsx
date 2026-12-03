import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRightIcon, ExternalLinkIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  ApplicationStatusBadge,
  applicationKeys,
  CandidateCell,
  exportRecruiterApplications,
  getRecruiterApplicationPage,
  RECRUITER_APPLICATION_PRINT_COLUMNS,
} from '@/entities/application/application'
import { employerJobApplicationsPath } from '@/entities/job/job'
import { useSiteSettings } from '@/entities/system/site-settings'
import { ApplicationMatchButton } from '@/features/employer/candidate/view-application-match'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { formatDateTime, formatTimeAgo } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, LinkButton, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import ExportButton from '@/shared/ui/data-table/ExportButton'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Toolbar } from '@/shared/ui/layout'
import {
  apiOrdering,
  applicationFilterChips,
  applicationFilterParams,
  storedTableOrdering,
  storeTableOrdering,
} from '../lib/application-filters'

const PAGE_SIZE = 10
const WEEK_MS = 7 * 86_400_000

// Hồ sơ trong tuần hiện "2 giờ trước", cũ hơn hiện ngày nộp.
const appliedLabel = (value) => (Date.now() - new Date(value).getTime() < WEEK_MS ? formatTimeAgo(value) : formatDate(value))

function columns(rankingEnabled) {
  return [
    {
      key: 'candidate',
      title: m.employer_job_cv_col_candidate(),
      card: 'title',
      render: (item) => {
        const name = item.candidate_name || item.candidate_email || m.employer_job_cv_candidate_fallback()
        return <CandidateCell name={name} meta={item.submitted_cv_title || item.cv_title || m.employer_job_cv_cv_fallback()} />
      },
    },
    rankingEnabled && { key: 'fit', title: m.employer_job_cv_col_fit(), sortField: 'ai_match', width: 180, render: (item) => <ApplicationMatchButton application={item} /> },
    { key: 'status', title: m.employer_job_cv_col_status(), width: 150, render: (item) => <ApplicationStatusBadge status={item.status} variant="dot" /> },
    {
      key: 'applied_at',
      title: m.employer_job_cv_col_applied_at(),
      sortField: 'applied_at',
      width: 140,
      render: (item) => <span title={formatDateTime(item.applied_at)} className="whitespace-nowrap">{appliedLabel(item.applied_at)}</span>,
    },
  ].filter(Boolean)
}

/** Hồ sơ đã nộp vào một tin: lọc theo trạng thái, bấm dòng mở hồ sơ ở màn CV ứng tuyển. */
export default function JobApplicationsTab({ job, summary, filter, onFilterChange, publicUrl }) {
  const navigate = useNavigate()
  const [keywordInput, setKeywordInput] = useState('')
  const keyword = useDebouncedValue(keywordInput.trim(), 400)
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const [chosenOrdering, setChosenOrdering] = useState(storedTableOrdering)
  // "Phù hợp nhất" đã lưu không còn hiệu lực khi tính năng tắt.
  const tableOrdering = chosenOrdering.includes('ai_match') && !rankingEnabled ? '' : chosenOrdering
  const ordering = apiOrdering(tableOrdering)
  // Trang thuộc về một tổ hợp lọc: đổi lọc thì về trang 1.
  const signature = `${filter}|${keyword}|${ordering}`
  const [pageState, setPageState] = useState({ signature, page: 1 })
  const page = pageState.signature === signature ? pageState.page : 1
  const filterParams = { job: job.public_id, latest: 1, ordering, ...(keyword ? { q: keyword } : {}), ...applicationFilterParams(filter) }
  const params = { ...filterParams, page, page_size: PAGE_SIZE }
  const applicationsQuery = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
    placeholderData: keepPreviousData,
  })
  const exportMutation = useMutation({
    mutationFn: () => exportRecruiterApplications(filterParams),
    onSuccess: ({ blob, filename }) => triggerBlobDownload(blob, filename),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_job_cv_export_failed())),
  })

  if (!summary.total) {
    return (
      <EmptyState
        scene="emptyStateCv"
        title={m.employer_job_cv_empty()}
        action={publicUrl && <LinkButton href={publicUrl} icon={<ExternalLinkIcon aria-hidden />}>{m.employer_job_cv_view_posting()}</LinkButton>}
      />
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Toolbar
        className="border-0 p-0"
        start={(
          <SearchInput
            aria-label={m.employer_job_cv_search_aria()}
            placeholder={m.employer_job_cv_search_placeholder()}
            value={keywordInput}
            onChange={setKeywordInput}
          />
        )}
        end={(
          <>
            <DataActions
              rows={applicationsQuery.data?.results}
              columns={RECRUITER_APPLICATION_PRINT_COLUMNS}
              allowExport={false}
              onRefresh={() => applicationsQuery.refetch()}
              refreshing={applicationsQuery.isFetching}
            />
            <ExportButton
              tone="excel"
              aria-label={m.employer_job_cv_export_aria()}
              title={m.employer_job_cv_export_tooltip()}
              disabled={!applicationsQuery.data?.count}
              loading={exportMutation.isPending}
              onClick={() => exportMutation.mutate()}
            >
              Excel
            </ExportButton>
            <LinkButton to={employerJobApplicationsPath(job)} iconRight={<ArrowRightIcon aria-hidden />}>{m.employer_job_cv_open_workspace()}</LinkButton>
          </>
        )}
      />
      <FilterChips
        ariaLabel={m.employer_job_cv_filter_aria()}
        value={filter}
        onChange={(value) => onFilterChange(value || 'all')}
        items={applicationFilterChips(summary, filter)}
      />
      {ordering === 'ai_match' && <p className="m-0 text-xs text-fg-muted">{m.employer_job_cv_fit_order_note()}</p>}
      <QueryState
        query={applicationsQuery}
        errorTitle={m.employer_job_cv_load_failed({ reason: getApiErrorMessage(applicationsQuery.error, m.employer_job_cv_try_later()) })}
        isEmpty={() => false}
        skeleton={<DataTable columns={columns(rankingEnabled)} loading caption={m.employer_job_cv_loading_aria()} />}
      >
        {(data) => (
          <div className={applicationsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <DataTable
              columns={columns(rankingEnabled)}
              rows={data.results || []}
              caption={m.employer_job_detail_tab_cv()}
              ordering={tableOrdering}
              onOrderingChange={(next) => {
                setChosenOrdering(next)
                storeTableOrdering(next)
              }}
              onRowClick={(item) => navigate(employerJobApplicationsPath(job, { applicationId: item.public_id }))}
              empty={(
                <EmptyState
                  compact
                  title={m.employer_job_cv_no_match()}
                  action={(
                    <Button onClick={() => {
                      setKeywordInput('')
                      onFilterChange('all')
                    }}
                    >
                      {m.employer_job_cv_clear_filters()}
                    </Button>
                  )}
                />
              )}
            />
          </div>
        )}
      </QueryState>
      {applicationsQuery.data?.count > PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={applicationsQuery.data.count}
          onChange={(next) => setPageState({ signature, page: next })}
        />
      )}
    </div>
  )
}
