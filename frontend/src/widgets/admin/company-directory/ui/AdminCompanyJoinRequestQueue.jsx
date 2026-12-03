import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { UserPlusIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminCompanyKeys,
  decideAdminCompanyJoinRequest,
  getAdminCompanyJoinRequests,
} from '@/entities/company/admin-company'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatDateTime } from '@/shared/lib/date-time'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, Pagination, QueryState, Segmented, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 20
const reviewerLabel = (row) => (row.awaiting_admin ? m.admin_join_request_reviewer_admin() : m.admin_join_request_reviewer_owner())
const EXPORT_COLUMNS = [
  { key: 'requester_name', label: m.admin_join_request_csv_requester() },
  { key: 'requester_email', label: m.admin_join_request_csv_email() },
  { key: 'requester_position', label: m.admin_join_request_csv_position() },
  { key: 'company_name', label: m.admin_join_request_csv_company() },
  { label: m.admin_join_request_csv_reviewer(), value: reviewerLabel },
  { key: 'created_at', label: m.admin_join_request_csv_created() },
]

/**
 * "Duyệt tham gia" requests. Owners decide their own company's requests; an
 * administrator decides only those of a company without a verified owner.
 */
export default function AdminCompanyJoinRequestQueue({ companyPublicId }) {
  const queryClient = useQueryClient()
  const [scope, setScope] = useState(companyPublicId ? 'all' : 'awaiting_admin')
  const [page, setPage] = useState(1)
  const params = {
    page,
    ...(companyPublicId && { company: companyPublicId }),
    ...(scope === 'awaiting_admin' && { awaiting_admin: 1 }),
  }
  const query = useQuery({
    queryKey: adminCompanyKeys.joinRequests(params),
    queryFn: ({ signal }) => getAdminCompanyJoinRequests(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const decide = useMutation({
    mutationFn: ({ publicId, decision }) => decideAdminCompanyJoinRequest(publicId, decision),
    onSuccess: (_saved, { decision }) => {
      queryClient.invalidateQueries({ queryKey: adminCompanyKeys.all })
      toast.success(decision === 'approve' ? 'Đã duyệt tham gia công ty.' : 'Đã từ chối yêu cầu.')
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'Không thể xử lý yêu cầu.')),
  })
  const busy = (row, decision) => decide.isPending
    && decide.variables?.publicId === row.public_id
    && decide.variables?.decision === decision

  // Máy chủ không nhận `ordering` cho hàng chờ này: danh sách luôn theo thời điểm gửi.
  const columns = [
    {
      key: 'requester',
      title: 'Người xin tham gia',
      card: 'title',
      minWidth: 220,
      render: (row) => (
        <div className="grid min-w-0">
          <span className="truncate font-semibold">{row.requester_name}</span>
          <span className="truncate text-xs text-fg-muted">{[row.requester_email, row.requester_position].filter(Boolean).join(' · ')}</span>
        </div>
      ),
    },
    !companyPublicId && {
      key: 'company',
      title: 'Công ty',
      render: (row) => <TextLink to={adminPath(`/cong-ty/${row.company_public_id}?tab=join-requests`)}>{row.company_name}</TextLink>,
    },
    {
      key: 'reviewer',
      title: 'Người duyệt',
      render: (row) => <Badge tone={row.awaiting_admin ? 'warning' : 'info'}>{reviewerLabel(row)}</Badge>,
    },
    { key: 'created_at', title: 'Gửi lúc', render: (row) => formatDateTime(row.created_at, { dateStyle: 'medium' }) },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (row.can_decide ? (
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="primary" loading={busy(row, 'approve')} onClick={() => decide.mutate({ publicId: row.public_id, decision: 'approve' })}>
            Duyệt
          </Button>
          <Button size="sm" danger loading={busy(row, 'reject')} onClick={() => decide.mutate({ publicId: row.public_id, decision: 'reject' })}>
            Từ chối
          </Button>
        </div>
      ) : <span className="text-xs text-fg-muted">Chờ quản lý công ty duyệt</span>),
    },
  ].filter(Boolean)
  const table = (rows) => (
    <DataTable
      columns={columns}
      rows={rows}
      loading={query.isPending}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Panel
      flush
      title="Yêu cầu tham gia công ty"
      description="Duyệt tham gia là việc của quản lý công ty. Quản trị viên chỉ duyệt khi công ty chưa có quản lý đã xác thực tài khoản."
    >
      {/* Phạm vi và trang giữ trong state cục bộ nên không có liên kết chia sẻ. */}
      <Toolbar
        end={(
          <DataActions
            rows={query.data?.results || []}
            columns={EXPORT_COLUMNS}
            filename={`yeu-cau-tham-gia-cong-ty-trang-${page}`}
            onRefresh={() => query.refetch()}
            refreshing={query.isFetching}
          />
        )}
      >
        <Segmented
          size="sm"
          value={scope}
          onChange={(value) => { setScope(value); setPage(1) }}
          options={[
            { value: 'awaiting_admin', label: 'Chờ quản trị viên' },
            { value: 'all', label: 'Tất cả đang chờ' },
          ]}
        />
      </Toolbar>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle="Không tải được yêu cầu tham gia"
        empty={<EmptyState icon={<UserPlusIcon />} title="Không có yêu cầu nào" compact />}
      >
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.count} onChange={setPage} />
        </div>
      )}
    </Panel>
  )
}
