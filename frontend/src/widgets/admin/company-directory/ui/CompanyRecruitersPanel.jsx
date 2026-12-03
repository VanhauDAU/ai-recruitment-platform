import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { UsersIcon } from 'lucide-react'
import { useLocation } from 'react-router'
import { InitialOnboardingStatus } from '@/entities/account/admin-account'
import {
  adminCompanyKeys,
  getAdminCompanyRecruiters,
  RECRUITER_VERIFICATION,
  recruiterVerificationMeta,
} from '@/entities/company/admin-company'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDateTime } from '@/shared/lib/date-time'
import { Avatar, Badge, EmptyState, Pagination, QueryState, SearchInput, Select, TextLink } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import AssignOwnerButton from './AssignOwnerButton'

const PAGE_SIZE = 20
const DEFAULT_ORDERING = 'created_at'
const ROLE_OPTIONS = [
  { value: '', label: 'Quản lý và thành viên' },
  { value: 'owner', label: 'Owner' },
  { value: 'member', label: 'Member' },
]
const STATUS_OPTIONS = [
  { value: '', label: 'Mọi trạng thái xác thực' },
  ...Object.entries(RECRUITER_VERIFICATION).map(([value, { label }]) => ({ value, label })),
]

function columns(company, origin) {
  return [
    {
      key: 'recruiter',
      title: 'Nhà tuyển dụng',
      sortField: 'user__full_name',
      card: 'title',
      minWidth: 220,
      render: ({ account }) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar src={account.avatar_url || undefined} name={account.full_name || account.email} />
          <div className="grid min-w-0">
            <TextLink quiet className="truncate font-semibold" to={adminPath(`/nha-tuyen-dung/${account.public_id}`)} state={{ origin }}>
              {account.full_name || account.email}
            </TextLink>
            <span className="truncate text-xs text-fg-muted">{account.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'company_role',
      title: 'Vai trò',
      sortField: 'company_role',
      render: (recruiter) => <Badge tone={recruiter.company_role === 'owner' ? 'brand' : 'neutral'}>{recruiter.company_role_label}</Badge>,
    },
    { key: 'position_title', title: 'Chức danh', sortField: 'position_title', render: (recruiter) => recruiter.position_title || '—' },
    {
      key: 'account_status',
      title: 'Tài khoản',
      sortField: 'user__status',
      render: ({ account }) => (
        <div className="grid justify-items-start gap-0.5">
          <Badge tone={account.status === 'active' && !account.is_deleted ? 'success' : 'danger'}>{account.is_deleted ? 'Đã xóa' : account.status}</Badge>
          <span className="text-xs text-fg-muted">Email: {account.email_verified ? 'đã xác thực' : 'chưa xác thực'}</span>
        </div>
      ),
    },
    {
      key: 'onboarding',
      title: 'Thiết lập ban đầu',
      sortField: 'initial_onboarding_completed',
      render: (recruiter) => <InitialOnboardingStatus onboarding={recruiter.initial_onboarding} completed={recruiter.onboarding_completed} />,
    },
    {
      key: 'verification',
      title: 'Xác thực đại diện NTD',
      sortField: 'verification_case__status',
      render: (recruiter) => {
        const meta = recruiterVerificationMeta(recruiter.verification?.status)
        return <Badge tone={meta.tone}>{meta.label}</Badge>
      },
    },
    { key: 'created_at', title: 'Tham gia', sortField: 'created_at', render: (recruiter) => formatDateTime(recruiter.created_at, { dateStyle: 'medium' }) },
    !company.has_eligible_owner && {
      key: 'assign_owner',
      title: '',
      align: 'right',
      card: 'plain',
      render: (recruiter) => recruiter.verification?.status === 'approved' && <AssignOwnerButton company={company} recruiter={recruiter} />,
    },
  ].filter(Boolean)
}

/** Tab "Nhà tuyển dụng": quản lý và thành viên của công ty; tên NTD mở hồ sơ của họ. */
export default function CompanyRecruitersPanel({ company }) {
  const location = useLocation()
  const list = useListParams({ keys: ['role', 'recruiter_status', 'recruiter_q', 'recruiter_ordering'], searchKey: 'recruiter_q' })
  const { role, recruiter_status: status, recruiter_q: q } = list.filters
  const ordering = list.filters.recruiter_ordering || DEFAULT_ORDERING
  const params = {
    page: list.page,
    ...(role && { role }),
    ...(status && { verification_status: status }),
    ...(q && { q }),
    ordering,
  }
  const query = useQuery({
    queryKey: adminCompanyKeys.recruiters(company.public_id, params),
    queryFn: ({ signal }) => getAdminCompanyRecruiters(company.public_id, params, { signal }),
    placeholderData: keepPreviousData,
  })
  const origin = { pathname: location.pathname, search: location.search, label: company.company_name }
  const table = (rows) => (
    <DataTable
      columns={columns(company, origin)}
      rows={rows}
      loading={query.isPending}
      ordering={ordering}
      onOrderingChange={(next) => list.set({ recruiter_ordering: next === DEFAULT_ORDERING ? '' : next || (ordering === DEFAULT_ORDERING ? '-created_at' : '') })}
      className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <Panel
      flush
      title={`Nhà tuyển dụng (${query.data?.count ?? company.recruiter_count})`}
      description="Quản lý công ty / thành viên là vai trò trong công ty; trạng thái xác thực thuộc từng tài khoản NTD."
    >
      <Toolbar start={<SearchInput value={list.search} onChange={list.setSearch} aria-label="Tìm nhà tuyển dụng" placeholder="Tên, email hoặc chức danh" />}>
        <Select aria-label="Lọc vai trò NTD" value={role} options={ROLE_OPTIONS} onChange={(value) => list.set({ role: value })} />
        <Select aria-label="Lọc trạng thái xác thực NTD" value={status} options={STATUS_OPTIONS} onChange={(value) => list.set({ recruiter_status: value })} />
      </Toolbar>
      <QueryState
        query={query}
        skeleton={table([])}
        errorTitle="Không thể tải danh sách nhà tuyển dụng"
        empty={<EmptyState icon={<UsersIcon />} title="Công ty chưa có NTD phù hợp" compact />}
      >
        {(data) => table(data.results)}
      </QueryState>
      {query.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
        </div>
      )}
    </Panel>
  )
}
