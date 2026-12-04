import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRightIcon, Inbox } from 'lucide-react'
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
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, LinkButton, Pagination, QueryState, SearchInput, Select, TextLink } from '@/shared/ui/core'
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
// Bộ lọc trên URL (giữ khi quay lại) và cũng là query của trang Hồ sơ ứng tuyển.
const FILTER_KEYS = ['job', 'status', 'scope', 'q']

/** Trang Hồ sơ ứng tuyển của chiến dịch với đúng bộ lọc đang xem; có `application` thì mở sẵn hồ sơ đó. */
function workspacePath(publicId, filters, ordering, application) {
  const params = new URLSearchParams({ campaign: publicId })
  FILTER_KEYS.forEach((key) => filters[key] && params.set(key, filters[key]))
  if (ordering !== 'newest') params.set('ordering', ordering)
  if (application) params.set('application', application.public_id)
  return employerAppPath(`/ho-so-ung-tuyen?${params}`)
}

function columns(detailPath, rankingEnabled) {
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
      key: 'actions',
      align: 'right',
      card: 'plain',
      render: (application) => <TextLink to={detailPath(application)}>{m.employer_campaign_cv_details()}</TextLink>,
    },
  ].filter(Boolean)
}

/**
 * Tab CV ứng tuyển: hồ sơ mới nhất của chiến dịch, lọc theo tin/trạng thái/phạm vi, sắp xếp ở
 * tiêu đề cột; bộ lọc nằm trên URL. Bấm dòng mở hồ sơ trong trang Hồ sơ ứng tuyển (không dựng lại
 * danh sách hồ sơ), mang theo bộ lọc để danh sách bên đó khớp với danh sách đang xem.
 */
export default function CampaignApplyCvPanel({ publicId }) {
  const navigate = useNavigate()
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const list = useListParams({ keys: [...FILTER_KEYS, 'ordering'] })
  const { filters, page } = list
  const ordering = filters.ordering || 'newest'
  const detailPath = (application) => workspacePath(publicId, filters, ordering, application)
  const params = {
    campaign: publicId,
    latest: 1,
    page,
    page_size: PAGE_SIZE,
    ordering,
    ...Object.fromEntries(FILTER_KEYS.filter((key) => filters[key]).map((key) => [key, filters[key]])),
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
  const hasFilters = FILTER_KEYS.some((key) => filters[key])
  const clear = () => list.set({ job: '', status: '', scope: '', q: '' })

  return (
    <Panel flush>
      <Toolbar
        start={<SearchInput value={list.search} onChange={list.setSearch} placeholder={m.employer_campaign_cv_search_placeholder()} aria-label={m.employer_campaign_cv_search_placeholder()} />}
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
            <LinkButton to={workspacePath(publicId, filters, ordering)} iconRight={<ArrowRightIcon aria-hidden />}>
              {m.employer_campaign_cv_open_workspace()}
            </LinkButton>
          </>
        )}
      >
        <div className="w-full sm:w-52">
          <Select
            aria-label={m.employer_campaign_cv_filter_job_aria()}
            value={filters.job}
            onChange={(job) => list.set({ job })}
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
            onChange={(status) => list.set({ status })}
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
          onChange={(scope) => list.set({ scope })}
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
              columns={columns(detailPath, rankingEnabled)}
              rows={data.results}
              ordering={TABLE_ORDERING[ordering] || ''}
              onOrderingChange={(next) => {
                const value = apiOrdering(next, ordering)
                list.set({ ordering: value === 'newest' ? '' : value })
              }}
              onRowClick={(application) => navigate(detailPath(application))}
              caption={m.employer_campaign_tab_apply_cv()}
            />
            {data.count > PAGE_SIZE && (
              <div className="border-t border-line px-4 py-3">
                <Pagination page={page} pageSize={PAGE_SIZE} total={data.count} onChange={list.setPage} />
              </div>
            )}
          </>
        )}
      </QueryState>
    </Panel>
  )
}
