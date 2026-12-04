import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarClock, CircleCheck, CirclePause, CirclePlay, Flag, Megaphone, PencilLine, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useEmployerReadiness } from '@/entities/account/employer-profile'
import {
  CAMPAIGN_ATTENTION_SCOPES,
  CAMPAIGN_SETUP_STATUSES,
  CAMPAIGN_STATUS_LABELS,
  CAMPAIGN_STATUS_TABS,
  campaignApiOrdering,
  campaignKeys,
  CampaignPeriod,
  campaignPeriodLabel,
  CampaignStatusBadge,
  campaignTableOrdering,
  campaignUnviewedCount,
  getCampaigns,
} from '@/entities/campaign/campaign'
import { CreateCampaignDialog } from '@/features/employer/campaign/manage-campaigns'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, LinkButton, Pagination, QueryState, SearchInput } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Page, PageHeader, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import { CampaignCell, CandidatesCell, HiredCell, JobsCell } from './ui/CampaignCells'

const PAGE_SIZE = 20
const STATUS_ICONS = {
  all: <Flag aria-hidden />,
  active: <CirclePlay aria-hidden />,
  paused: <CirclePause aria-hidden />,
  scheduled: <CalendarClock aria-hidden />,
  draft: <PencilLine aria-hidden />,
  ended: <CircleCheck aria-hidden />,
}
const LIST_PATH = employerAppPath('/chien-dich')
// Chỉ số đếm như bảng; không xuất tên ứng viên của ảnh đại diện.
const EXPORT_COLUMNS = [
  { key: 'name', label: m.employer_campaign_list_col_campaign() },
  { label: m.employer_campaign_list_col_period(), value: campaignPeriodLabel },
  { label: m.employer_campaign_list_col_status(), value: (campaign) => CAMPAIGN_STATUS_LABELS[campaign.status] || campaign.status },
  { key: 'job_count', label: m.employer_campaign_jobs_col_job() },
  { key: 'candidate_count', label: m.employer_campaign_cv_col_candidate() },
  {
    label: m.employer_campaign_report_applications(),
    value: (campaign) => campaign.application_pair_count ?? campaign.application_submission_count ?? campaign.application_count,
  },
  { key: 'accepted_count', label: m.employer_campaign_list_csv_hired() },
  { key: 'headcount', label: m.employer_campaign_list_csv_headcount() },
]
const detailPath = (campaign, suffix = '') => employerAppPath(`/chien-dich/${campaign.public_id}${suffix}`)

// Việc kế tiếp hợp với trạng thái của dòng; dòng nào cũng mở được chi tiết bằng tên.
function nextAction(campaign, candidateDataAccess) {
  if (CAMPAIGN_SETUP_STATUSES.includes(campaign.status)) {
    return { label: m.employer_campaign_list_action_setup(), to: detailPath(campaign) }
  }
  const unviewed = campaignUnviewedCount(campaign)
  if (candidateDataAccess && unviewed > 0) {
    return { label: m.employer_campaign_list_action_view_new_cv({ count: unviewed }), to: detailPath(campaign, '?active_tab=apply_cv') }
  }
  return null
}

/** Cột bảng chiến dịch; tên cột sắp xếp được khớp `campaignTableOrdering`. */
function campaignColumns({ candidateDataAccess }) {
  return [
    {
      key: 'name',
      title: m.employer_campaign_list_col_campaign(),
      sortField: 'name',
      card: 'title',
      minWidth: 240,
      render: (campaign) => <CampaignCell campaign={campaign} />,
    },
    {
      key: 'period',
      title: m.employer_campaign_list_col_period(),
      sortField: 'created',
      minWidth: 150,
      render: (campaign) => <CampaignPeriod campaign={campaign} className="text-fg-muted" />,
    },
    { key: 'status', title: m.employer_campaign_list_col_status(), render: (campaign) => <CampaignStatusBadge status={campaign.status} /> },
    { key: 'jobs', title: m.employer_campaign_jobs_col_job(), minWidth: 150, render: (campaign) => <JobsCell campaign={campaign} /> },
    {
      key: 'candidates',
      title: m.employer_campaign_cv_col_candidate(),
      minWidth: 170,
      render: (campaign) => <CandidatesCell campaign={campaign} candidateDataAccess={candidateDataAccess} />,
    },
    { key: 'hired', title: m.employer_campaign_list_col_progress(), render: (campaign) => <HiredCell campaign={campaign} /> },
    {
      key: 'actions',
      align: 'right',
      card: 'plain',
      render: (campaign) => {
        const action = nextAction(campaign, candidateDataAccess)
        return action
          ? <LinkButton to={action.to} size="sm" variant="primary">{action.label}</LinkButton>
          : <LinkButton to={detailPath(campaign)} size="sm">{m.employer_campaign_list_action_open()}</LinkButton>
      },
    },
  ]
}

/** Danh sách chiến dịch; `creating` (route …/tao-moi) mở sẵn hộp thoại tạo chiến dịch. */
export default function CampaignList({ creating = false }) {
  const navigate = useNavigate()
  const [createOpen, setCreateOpen] = useState(creating)
  // Đóng hộp thoại mở từ link …/tao-moi thì về đúng URL danh sách.
  const closeCreate = () => {
    setCreateOpen(false)
    if (creating) navigate(LIST_PATH, { replace: true })
  }
  const list = useListParams({ keys: ['status', 'scope', 'q', 'ordering'] })
  const { canAccessCandidateData } = useEmployerReadiness()
  const campaignsQuery = useQuery({
    queryKey: campaignKeys.list(list.params),
    queryFn: () => getCampaigns(list.params),
    // Giữ dòng và số đếm trên màn trong lúc tải bộ lọc/trang kế tiếp.
    placeholderData: keepPreviousData,
  })
  const data = campaignsQuery.data
  const columns = campaignColumns({ candidateDataAccess: canAccessCandidateData })
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={campaignsQuery.isPending}
      ordering={campaignTableOrdering(list.filters.ordering)}
      onOrderingChange={(next) => list.setOrdering(campaignApiOrdering(next))}
      rowProps={(campaign) => ({ 'data-testid': `campaign-row-${campaign.public_id}` })}
      caption={m.employer_workspace_title_campaigns()}
      className={campaignsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Page>
      <PageHeader
        title={m.employer_workspace_title_campaigns()}
        help={[m.employer_page_help_campaigns_1(), m.employer_page_help_campaigns_2(), m.employer_page_help_campaigns_3(), m.employer_page_help_campaigns_4()]}
        actions={<Button variant="primary" icon={<Plus aria-hidden />} onClick={() => setCreateOpen(true)}>{m.employer_campaign_list_create()}</Button>}
      />
      <StatTiles
        ariaLabel={m.employer_campaign_list_status_tabs_aria()}
        value={list.filters.status}
        onChange={(status) => list.set({ status })}
        items={CAMPAIGN_STATUS_TABS.map((tab) => ({
          key: tab.countKey,
          value: tab.value,
          label: tab.label,
          icon: STATUS_ICONS[tab.countKey],
          count: data?.status_counts?.[tab.countKey] === undefined ? undefined : formatNumber(data.status_counts[tab.countKey]),
        }))}
      />
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              aria-label={m.employer_campaign_list_search_aria()}
              placeholder={m.employer_campaign_list_search_placeholder()}
            />
          )}
          end={(
            <>
              {list.hasFilters && <Button variant="ghost" onClick={list.clear}>{m.employer_campaign_list_clear_filters()}</Button>}
              <DataActions
                rows={data?.results}
                columns={EXPORT_COLUMNS}
                filename={`chien-dich-trang-${list.page}`}
                exportLabel={m.employer_campaign_list_export_scope({ count: data?.results?.length || 0, page: list.page })}
                onRefresh={() => campaignsQuery.refetch()}
                refreshing={campaignsQuery.isFetching}
              />
            </>
          )}
        />
        <div className="border-b border-line px-3 py-2.5">
          <FilterChips
            label={m.employer_campaign_list_attention_label()}
            ariaLabel={m.employer_campaign_list_attention_aria()}
            value={list.filters.scope}
            onChange={(scope) => list.set({ scope })}
            items={CAMPAIGN_ATTENTION_SCOPES.map((item) => ({ ...item, count: data?.attention_counts?.[item.value] }))}
          />
        </div>
        <div className="[&>[role=alert]]:m-3">
          <QueryState
            query={campaignsQuery}
            skeleton={table([])}
            errorTitle={m.employer_campaign_list_load_error()}
            empty={(
              <EmptyState
                icon={<Megaphone />}
                title={list.hasFilters ? m.employer_campaign_list_empty_filtered() : m.employer_campaign_list_empty()}
                action={list.hasFilters
                  ? <Button onClick={list.clear}>{m.employer_campaign_list_clear_filters()}</Button>
                  : <Button variant="primary" icon={<Plus aria-hidden />} onClick={() => setCreateOpen(true)}>{m.employer_campaign_list_create_first()}</Button>}
              />
            )}
          >
            {(page) => table(page.results)}
          </QueryState>
        </div>
        {data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
      <CreateCampaignDialog open={createOpen} onClose={closeCreate} />
    </Page>
  )
}
