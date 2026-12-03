import { MessageCircleIcon, SendIcon } from 'lucide-react'
import { useStartConversation } from '@/entities/messaging/conversation'
import { useSiteSettings } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { employerAppPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { Button, Combobox, DateRangeFilter, EmptyState, LinkButton, Pagination, QueryState, Select, StatusDot } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import useConnectionRequests, { CONNECTION_STATUSES, PAGE_SIZE } from '../model/use-connection-requests'

const STATUS = {
  pending: { tone: 'warning', label: () => m.employer_workspace_conn_status_pending() },
  accepted: { tone: 'success', label: () => m.employer_workspace_conn_status_accepted() },
  declined: { tone: 'neutral', label: () => m.employer_workspace_conn_status_declined() },
}

const statusOf = (invitation) => STATUS[invitation.status] ?? STATUS.pending
// Ứng viên chỉ có mã ẩn danh như trên bảng.
const EXPORT_COLUMNS = [
  { key: 'code', label: m.employer_workspace_conn_col_candidate() },
  { label: m.employer_workspace_conn_col_job(), value: (invitation) => invitation.job?.title },
  { label: m.employer_workspace_conn_filter_campaign(), value: (invitation) => invitation.campaign?.name || m.employer_workspace_conn_no_campaign() },
  { key: 'invited_at', label: m.employer_workspace_conn_col_sent() },
  { label: m.employer_workspace_conn_col_status(), value: (invitation) => statusOf(invitation).label() },
  { key: 'responded_at', label: m.employer_workspace_conn_csv_responded_at() },
]

function MessageButton({ invitation, startConversation }) {
  const pending = startConversation.isPending && startConversation.variables?.invitation === invitation.public_id
  return (
    <Button
      size="sm"
      icon={<MessageCircleIcon aria-hidden />}
      loading={pending}
      disabled={startConversation.isPending && !pending}
      onClick={() => startConversation.mutate({ invitation: invitation.public_id })}
    >
      {m.employer_workspace_search_message()}
    </Button>
  )
}

function columns({ canMessage, startConversation }) {
  return [
    {
      key: 'candidate',
      title: m.employer_workspace_conn_col_candidate(),
      card: 'title',
      render: (invitation) => <span className="font-semibold text-fg">{invitation.code}</span>,
    },
    {
      key: 'job',
      title: m.employer_workspace_conn_col_job(),
      minWidth: 220,
      render: (invitation) => (
        <div className="min-w-0">
          <p className="m-0 truncate font-medium text-fg">{invitation.job.title}</p>
          <p className="m-0 truncate text-xs text-fg-muted">{invitation.campaign?.name || m.employer_workspace_conn_no_campaign()}</p>
        </div>
      ),
    },
    {
      key: 'sent',
      title: m.employer_workspace_conn_col_sent(),
      render: (invitation) => <span className="whitespace-nowrap text-fg-muted">{formatDateTime(invitation.invited_at)}</span>,
    },
    {
      key: 'status',
      title: m.employer_workspace_conn_col_status(),
      render: (invitation) => {
        const status = statusOf(invitation)
        return (
          <div>
            <StatusDot tone={status.tone}>{status.label()}</StatusDot>
            {invitation.responded_at && (
              <p className="m-0 text-xs text-fg-muted">{m.employer_workspace_conn_responded({ date: formatDate(invitation.responded_at) })}</p>
            )}
          </div>
        )
      },
    },
    canMessage && {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (invitation) => invitation.status === 'accepted' && (
        <MessageButton invitation={invitation} startConversation={startConversation} />
      ),
    },
  ].filter(Boolean)
}

/**
 * "Quản lý yêu cầu kết nối CV": lời mời kết nối NTD đã gửi từ Tìm CV, lọc theo chiến dịch,
 * trạng thái và thời gian gửi. Ứng viên giữ mã ẩn danh; đã đồng ý thì nhắn tin qua ProCV Connect.
 */
export default function ConnectionRequestWorkspace() {
  const workspace = useConnectionRequests()
  const { filters, query } = workspace
  const startConversation = useStartConversation('employer')
  const canMessage = useSiteSettings().settings.connect_enabled === true
  const total = query.data?.count || 0

  return (
    <Panel flush>
      <div className="flex flex-col gap-2 border-b border-line px-3 py-3 sm:flex-row sm:flex-wrap sm:items-center">
        <span className="text-sm text-fg-muted">{m.employer_workspace_conn_filters()}</span>
        <div className="w-full sm:w-56">
          <Combobox
            aria-label={m.employer_workspace_conn_filter_campaign()}
            placeholder={m.employer_workspace_conn_filter_campaign()}
            loading={workspace.campaignOptionsLoading}
            options={workspace.campaignOptions}
            value={filters.campaign}
            onChange={(value) => workspace.setFilter('campaign', value)}
          />
        </div>
        <div className="w-full sm:w-48">
          <Select
            aria-label={m.employer_workspace_conn_filter_status()}
            placeholder={m.employer_workspace_conn_filter_status()}
            value={CONNECTION_STATUSES.includes(filters.status) ? filters.status : null}
            onChange={(value) => workspace.setFilter('status', value)}
            options={[
              { value: '', label: m.employer_workspace_conn_all_statuses() },
              ...CONNECTION_STATUSES.map((value) => ({ value, label: STATUS[value].label() })),
            ]}
          />
        </div>
        <div className="w-full sm:w-52">
          <DateRangeFilter
            aria-label={m.employer_workspace_conn_filter_time()}
            value={workspace.dateRange}
            onChange={workspace.setDateRange}
          />
        </div>
        {workspace.hasFilters && (
          <Button size="sm" variant="ghost" className="self-start sm:ml-auto sm:self-auto" onClick={workspace.clearFilters}>
            {m.employer_workspace_app_clear_filters()}
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-1.5">
        <p className="m-0 text-[13px] text-fg-muted">{m.employer_workspace_conn_found({ count: formatNumber(total) })}</p>
        <DataActions
          rows={query.data?.results}
          columns={EXPORT_COLUMNS}
          filename={`yeu-cau-ket-noi-trang-${workspace.page}`}
          exportLabel={m.employer_workspace_export_scope({ count: query.data?.results?.length || 0, page: workspace.page })}
          onRefresh={() => query.refetch()}
          refreshing={query.isFetching}
        />
      </div>
      <QueryState
        query={query}
        errorTitle={m.employer_workspace_conn_load_failed()}
        empty={workspace.hasFilters ? (
          <EmptyState
            compact
            title={m.employer_workspace_conn_filtered_empty()}
            action={<Button onClick={workspace.clearFilters}>{m.employer_workspace_app_clear_filters()}</Button>}
          />
        ) : (
          <EmptyState
            icon={<SendIcon />}
            title={m.employer_workspace_conn_empty_title()}
            description={m.employer_workspace_conn_empty_description()}
            action={<LinkButton to={employerAppPath('/tim-ung-vien')}>{m.employer_workspace_conn_empty_action()}</LinkButton>}
          />
        )}
      >
        {(data) => (
          <>
            <DataTable
              columns={columns({ canMessage, startConversation })}
              rows={data.results}
              caption={m.employer_workspace_title_connection_requests()}
            />
            {data.count > PAGE_SIZE && (
              <div className="border-t border-line px-4 py-3">
                <Pagination page={workspace.page} pageSize={PAGE_SIZE} total={data.count} onChange={workspace.setPage} />
              </div>
            )}
          </>
        )}
      </QueryState>
    </Panel>
  )
}
