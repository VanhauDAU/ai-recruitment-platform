import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Inbox } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import {
  ApplicationStatusBadge,
  applicationKeys,
  CandidateCell,
  exportRecruiterApplications,
  getRecruiterApplicationPage,
  RECRUITER_APPLICATION_PRINT_COLUMNS,
  RECRUITER_APPLICATION_STATUSES,
} from '@/entities/application/application'
import { campaignKeys, getCampaignReport } from '@/entities/campaign/campaign'
import { getEmployerJobs, jobKeys } from '@/entities/job/job'
import { useSiteSettings } from '@/entities/system/site-settings'
import { ApplicationMatchButton } from '@/features/employer/candidate/view-application-match'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import useDebouncedValue from '@/shared/hooks/use-debounced-value'
import { formatDateTime } from '@/shared/lib/date-time'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, Pagination, QueryState, SearchInput, Select, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import ExportButton from '@/shared/ui/data-table/ExportButton'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 10
// Sắp xếp theo tiêu đề cột ↔ `ordering` của API (mặc định mới nộp trước).
const TABLE_ORDERING = { newest: '-applied', oldest: 'applied', name: 'name', ai_match: '-ai_match' }
function apiOrdering(next, current) {
  if (next === 'name') return 'name'
  if (next === 'applied' || (next === '' && current === 'newest')) return 'oldest'
  if (next === 'ai_match' || next === '-ai_match') return 'ai_match'
  return 'newest'
}
const detailPath = (publicId, application) => employerAppPath(`/ho-so-ung-tuyen?campaign=${publicId}&application=${application.public_id}`)

function columns(publicId, rankingEnabled) {
  return [
    {
      key: 'candidate',
      title: m.employer_campaign_cv_col_candidate(),
      sortField: 'name',
      card: 'title',
      minWidth: 220,
      render: (application) => (
        <CandidateCell
          name={application.candidate_name || application.candidate_email || m.employer_campaign_cv_candidate_fallback()}
          avatarUrl={application.candidate_avatar_url}
          meta={application.candidate_email}
        />
      ),
    },
    { key: 'job', title: m.employer_campaign_jobs_col_job(), minWidth: 160, render: (application) => application.job_title || '—' },
    {
      key: 'cv',
      title: m.employer_campaign_cv_col_submitted_cv(),
      minWidth: 140,
      render: (application) => application.submitted_cv_title || application.cv_title || m.employer_campaign_cv_default_title(),
    },
    rankingEnabled && {
      key: 'fit',
      title: m.fit_column_title(),
      sortField: 'ai_match',
      render: (application) => <ApplicationMatchButton application={application} />,
    },
    {
      key: 'applied',
      title: m.employer_campaign_cv_col_applied_at(),
      sortField: 'applied',
      render: (application) => <span className="whitespace-nowrap text-fg-muted">{formatDateTime(application.applied_at)}</span>,
    },
    { key: 'status', title: m.employer_campaign_cv_col_status(), render: (application) => <ApplicationStatusBadge status={application.status} variant="dot" /> },
    {
      key: 'open',
      title: '',
      align: 'right',
      card: 'plain',
      render: (application) => <TextLink to={detailPath(publicId, application)}>{m.employer_campaign_cv_details()}</TextLink>,
    },
  ].filter(Boolean)
}

/**
 * Tab CV ứng tuyển: hồ sơ mới nhất của chiến dịch, lọc theo tin/trạng thái/phạm vi, sắp xếp ở
 * tiêu đề cột; bấm dòng mở hồ sơ trong trang Hồ sơ ứng tuyển (không dựng lại danh sách hồ sơ).
 */
export default function CampaignApplyCvPanel({ publicId }) {
  const navigate = useNavigate()
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const [filters, setFilters] = useState({ job: '', status: '', scope: '', ordering: 'newest' })
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const keyword = useDebouncedValue(search.trim(), 400)
  const update = (next) => {
    setFilters((current) => ({ ...current, ...next }))
    setPage(1)
  }
  const params = {
    campaign: publicId,
    latest: 1,
    page,
    page_size: PAGE_SIZE,
    ordering: filters.ordering,
    ...(keyword ? { q: keyword } : {}),
    ...(filters.job ? { job: filters.job } : {}),
    ...(filters.scope ? { scope: filters.scope } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  }
  const applicationsQuery = useQuery({
    queryKey: applicationKeys.recruiterList(params),
    queryFn: () => getRecruiterApplicationPage(params),
    placeholderData: keepPreviousData,
  })
  const reportQuery = useQuery({ queryKey: campaignKeys.report(publicId), queryFn: () => getCampaignReport(publicId) })
  const jobsQuery = useQuery({
    queryKey: jobKeys.employerList({ campaign: publicId }),
    queryFn: () => getEmployerJobs({ campaign: publicId, page_size: 60 }),
  })
  const exportMutation = useMutation({
    mutationFn: () => exportRecruiterApplications({ ...params, page: undefined, page_size: undefined }),
    onSuccess: ({ blob, filename }) => triggerBlobDownload(blob, filename),
    onError: (error) => toast.error(getApiErrorMessage(error, m.employer_campaign_cv_export_error())),
  })
  const report = reportQuery.data || {}
  const total = applicationsQuery.data?.count || 0
  const hasFilters = Boolean(keyword || filters.job || filters.status || filters.scope)
  const clear = () => {
    setSearch('')
    update({ job: '', status: '', scope: '' })
  }

  return (
    <Panel flush>
      <Toolbar
        start={<SearchInput value={search} onChange={(value) => { setSearch(value); setPage(1) }} placeholder={m.employer_campaign_cv_search_placeholder()} aria-label={m.employer_campaign_cv_search_placeholder()} />}
        end={(
          <>
            {/* "Xuất danh sách CV" xuất cả bộ lọc ở server; nút ở đây chỉ tải lại và in trang đang xem. */}
            <DataActions
              rows={applicationsQuery.data?.results}
              columns={RECRUITER_APPLICATION_PRINT_COLUMNS}
              allowExport={false}
              onRefresh={() => Promise.all([applicationsQuery.refetch(), reportQuery.refetch()])}
              refreshing={applicationsQuery.isFetching || reportQuery.isFetching}
            />
            <ExportButton
              tone="excel"
              aria-label={m.employer_campaign_cv_export()}
              disabled={!total}
              loading={exportMutation.isPending}
              onClick={() => exportMutation.mutate()}
            >
              {m.employer_campaign_cv_export()}
            </ExportButton>
          </>
        )}
      >
        <div className="w-full sm:w-52">
          <Select
            aria-label={m.employer_campaign_cv_filter_job_aria()}
            value={filters.job}
            onChange={(job) => update({ job })}
            options={[
              { value: '', label: m.employer_campaign_cv_all_jobs() },
              ...(jobsQuery.data || []).map((job) => ({ value: job.public_id, label: job.title || m.employer_campaign_untitled_job() })),
            ]}
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            aria-label={m.employer_campaign_cv_filter_status_aria()}
            value={filters.status}
            onChange={(status) => update({ status })}
            options={[
              { value: '', label: m.employer_campaign_jobs_all_statuses() },
              ...RECRUITER_APPLICATION_STATUSES.map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
      </Toolbar>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <FilterChips
          ariaLabel={m.employer_campaign_cv_filter_scope_aria()}
          value={filters.scope}
          onChange={(scope) => update({ scope })}
          items={[
            { value: 'unread', label: m.employer_campaign_cv_scope_unread(), count: report.unviewed_count || 0 },
            { value: 'unanswered', label: m.employer_campaign_cv_scope_unanswered(), count: report.unanswered_count || 0 },
          ]}
        />
        <span className="text-[13px] text-fg-muted">{m.employer_campaign_cv_found({ count: formatNumber(total) })}</span>
      </div>
      <QueryState
        query={applicationsQuery}
        errorTitle={m.employer_campaign_cv_load_error()}
        empty={(
          <EmptyState
            icon={<Inbox />}
            title={m.employer_campaign_cv_empty()}
            action={hasFilters && <Button onClick={clear}>{m.employer_campaign_cv_reset()}</Button>}
          />
        )}
      >
        {(data) => (
          <>
            <DataTable
              columns={columns(publicId, rankingEnabled)}
              rows={data.results}
              ordering={TABLE_ORDERING[filters.ordering] || ''}
              onOrderingChange={(next) => update({ ordering: apiOrdering(next, filters.ordering) })}
              onRowClick={(application) => navigate(detailPath(publicId, application))}
              caption={m.employer_campaign_tab_apply_cv()}
            />
            {data.count > PAGE_SIZE && (
              <div className="border-t border-line px-4 py-3">
                <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onChange={setPage} />
              </div>
            )}
          </>
        )}
      </QueryState>
    </Panel>
  )
}
