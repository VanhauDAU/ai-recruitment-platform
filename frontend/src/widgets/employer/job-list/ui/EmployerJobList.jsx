import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  CircleCheckIcon,
  ClockIcon,
  EyeOffIcon,
  FileTextIcon,
  PencilLineIcon,
  PlusIcon,
  SquareIcon,
} from 'lucide-react'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import {
  EMPLOYER_JOB_STATUS_FILTERS,
  employerJobStatus,
  formatLocations,
  getEmployerJobPage,
  jobDisplayTitle,
  jobKeys,
} from '@/entities/job/job'
import { useJobActions } from '@/features/employer/job/manage-job'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, Combobox, EmptyState, LinkButton, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { jobListColumns } from './job-list-columns'

const PAGE_SIZE = 20
const FILTER_KEYS = ['status', 'q', 'campaign', 'attention', 'ordering']
const STATUS_ICONS = {
  all: <FileTextIcon aria-hidden />,
  active: <CircleCheckIcon aria-hidden />,
  hidden: <EyeOffIcon aria-hidden />,
  draft: <PencilLineIcon aria-hidden />,
  expired: <ClockIcon aria-hidden />,
  closed: <SquareIcon aria-hidden />,
}
// `attention` lọc trong tab đang mở; số đếm từ `attention_counts`.
const ATTENTION_FILTERS = [
  { value: 'unviewed', label: m.employer_job_list_attention_unviewed },
  { value: 'expiring', label: m.employer_job_list_attention_expiring },
]
// Excel chỉ gồm số liệu bảng đã hiện; không có tên ứng viên của ô "Ứng viên gần đây".
const EXPORT_COLUMNS = [
  { key: 'code', label: m.employer_job_list_csv_code() },
  { label: m.employer_job_list_col_job(), value: jobDisplayTitle },
  { label: m.employer_job_list_col_status(), value: (job) => employerJobStatus(job).label },
  { label: m.employer_job_preview_filter_location(), value: formatLocations },
  { key: 'campaign_name', label: m.employer_campaign_list_col_campaign() },
  { label: m.employer_job_list_col_candidates(), value: (job) => job.candidate_count ?? job.application_count ?? 0 },
  { key: 'unviewed_application_count', label: m.employer_job_header_unviewed() },
  { key: 'view_count', label: m.employer_job_list_col_views() },
  { label: m.employer_job_list_col_closes(), value: (job) => job.closes_on || job.deadline },
]

/** Danh sách tin của công ty: lọc trạng thái, việc cần xử lý, chiến dịch, tìm kiếm và sắp xếp theo cột. */
export default function EmployerJobList() {
  const list = useListParams({ keys: FILTER_KEYS })
  const { filters } = list
  const actions = useJobActions()
  const { canAccessCandidateData } = useEmployerReadiness()
  const jobsQuery = useQuery({
    queryKey: jobKeys.employerList(list.params),
    queryFn: () => getEmployerJobPage(list.params),
    // Giữ dòng và số đếm trên màn khi tab/trang kế tiếp đang tải.
    placeholderData: keepPreviousData,
  })
  const campaignsQuery = useQuery({ queryKey: campaignKeys.options, queryFn: getCampaignOptions, staleTime: 60_000 })
  const page = jobsQuery.data
  const counts = page?.status_counts
  const hasFilters = list.hasFilters

  // Lần đầu chưa có tin nào: một lời mời đăng tin thay cho bảng trống.
  if (page && !hasFilters && counts?.all === 0) {
    return (
      <EmptyState
        scene="emptyStateJobs"
        title={m.employer_job_list_empty()}
        action={<LinkButton variant="primary" icon={<PlusIcon aria-hidden />} to={employerAppPath('/tin-tuyen-dung/tao-moi')}>{m.employer_job_list_post_first()}</LinkButton>}
      />
    )
  }

  const columns = jobListColumns({ actions, candidateDataAccess: canAccessCandidateData })
  const campaignOptions = [
    { value: '', label: m.employer_job_list_campaign_all() },
    ...(campaignsQuery.data || []).map((item) => ({ value: item.public_id, label: item.name })),
  ]

  return (
    <>
      <StatTiles
        ariaLabel={m.employer_job_list_status_filter_aria()}
        value={filters.status}
        onChange={(status) => list.set({ status })}
        items={EMPLOYER_JOB_STATUS_FILTERS.map((item) => ({
          key: item.countKey,
          value: item.value,
          label: item.label(),
          icon: STATUS_ICONS[item.countKey],
          count: counts ? formatNumber(counts[item.countKey] || 0) : undefined,
        }))}
      />
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label={m.employer_job_list_search_aria()}
              placeholder={m.employer_job_list_search_placeholder()}
              value={list.search}
              onChange={list.setSearch}
            />
          )}
          end={(
            <>
              {hasFilters && <Button variant="ghost" onClick={list.clear}>{m.employer_job_list_clear_filters()}</Button>}
              <DataActions
                rows={page?.results}
                columns={EXPORT_COLUMNS}
                filename={`tin-tuyen-dung-trang-${list.page}`}
                exportLabel={m.employer_job_list_export_scope({ count: page?.results?.length || 0, page: list.page })}
                onRefresh={() => jobsQuery.refetch()}
                refreshing={jobsQuery.isFetching}
              />
            </>
          )}
        >
          <div className="w-full sm:w-64">
            <Combobox
              aria-label={m.employer_job_list_campaign_aria()}
              options={campaignOptions}
              loading={campaignsQuery.isPending}
              // Chờ tên chiến dịch tải xong rồi mới hiện giá trị từ URL.
              value={filters.campaign && !campaignsQuery.data ? '' : filters.campaign}
              placeholder={m.employer_job_list_campaign_all()}
              onChange={(campaign) => list.set({ campaign })}
            />
          </div>
        </Toolbar>
        <div className="border-b border-line px-3 py-2.5">
          <FilterChips
            label={m.employer_job_list_attention_label()}
            ariaLabel={m.employer_job_list_attention_aria()}
            value={filters.attention}
            onChange={(attention) => list.set({ attention })}
            items={ATTENTION_FILTERS.map((item) => ({ value: item.value, label: item.label(), count: page?.attention_counts?.[item.value] }))}
          />
        </div>
        <QueryState
          query={jobsQuery}
          errorTitle={m.employer_job_list_load_failed({ reason: getApiErrorMessage(jobsQuery.error, m.employer_job_detail_try_later()) })}
          isEmpty={() => false}
          skeleton={<DataTable columns={columns} loading caption={m.employer_job_list_loading_aria()} />}
        >
          {(data) => (
            <div aria-busy={jobsQuery.isFetching} className={jobsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <DataTable
                columns={columns}
                rows={data.results || []}
                ordering={filters.ordering}
                onOrderingChange={list.setOrdering}
                caption={m.employer_job_list_col_job()}
                rowProps={(job) => ({ 'data-testid': `job-list-item-${job.public_id}` })}
                empty={(
                  <EmptyState
                    compact
                    title={m.employer_job_list_no_match()}
                    action={<Button onClick={list.clear}>{m.employer_job_list_clear_filters()}</Button>}
                  />
                )}
              />
            </div>
          )}
        </QueryState>
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={page?.count || 0} onChange={list.setPage} />
        </div>
      </Panel>
      {actions.confirmationModal}
    </>
  )
}
