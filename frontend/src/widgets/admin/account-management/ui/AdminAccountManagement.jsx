import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  CircleCheckIcon,
  ClipboardCheckIcon,
  ClockIcon,
  LockIcon,
  MailIcon,
  RefreshCwIcon,
  UnlinkIcon,
  UsersIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { adminAccountKeys, getAdminAccounts, getAdminAccountSummary } from '@/entities/account/admin-account'
import { useAdminAccess } from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import {
  adminCompanyDomainClaimKeys,
  getAdminCompanyDomainClaimSummary,
} from '@/entities/company/admin-employer-verification'
import { AdminCompanyDomainReview } from '@/features/admin/company/review-company-domain'
import { useRealtimeOpen } from '@/shared/api/use-realtime'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Tabs } from '@/shared/ui/core'
import {
  ACCOUNT_QUERY_KEYS,
  accountApiParams,
  LIST_KEYS,
  PAGE_SIZES,
  pageSizeFromQuery,
  VERIFICATION_QUERY_KEYS,
} from '../model/account-query'
import { activeRecruiterSegment, applyRecruiterSegment, RECRUITER_SEGMENTS } from '../model/recruiter-segments'
import AccountEditDialog from './AccountEditDialog'
import AccountList from './AccountList'
import AccountQuickSheet from './AccountQuickSheet'
import VerificationQueuePanel from './VerificationQueuePanel'

const SEGMENT_ICONS = {
  all: <UsersIcon aria-hidden />,
  admin_queue: <ClipboardCheckIcon aria-hidden />,
  overdue: <ClockIcon aria-hidden />,
  resubmission: <RefreshCwIcon aria-hidden />,
  companyless: <UnlinkIcon aria-hidden />,
  restricted: <LockIcon aria-hidden />,
}
const USER_TILES = [
  { value: 'all', label: m.admin_account_list_tile_total(), metric: 'total', icon: <UsersIcon aria-hidden /> },
  { value: 'active', label: m.admin_account_list_tile_active(), metric: 'active', icon: <CircleCheckIcon aria-hidden /> },
  { value: 'restricted', label: m.admin_account_list_tile_restricted(), metric: 'restricted', icon: <LockIcon aria-hidden /> },
  { value: 'unverified', label: m.admin_account_list_tile_unverified(), metric: 'unverified', icon: <MailIcon aria-hidden /> },
]
const USER_TILE_FILTERS = {
  all: {},
  active: { status: 'active' },
  restricted: { status: 'inactive,banned' },
  unverified: { email_verified: 'false' },
}
// Lọc nhanh: của ứng viên mỗi chip đặt một bộ lọc; của NTD chọn một việc cần làm.
const USER_CHIPS = [
  { value: 'pending', label: m.admin_account_list_chip_pending(), filters: { status: 'pending' } },
  { value: 'session', label: m.admin_account_list_chip_session(), filters: { has_active_session: 'true' } },
]
const RECRUITER_CHIPS = [
  { value: 'verification_review', label: m.admin_recruiter_list_chip_review() },
  { value: 'awaiting_submission', label: m.admin_recruiter_list_chip_submission() },
  { value: 'awaiting_onboarding', label: m.admin_recruiter_list_chip_onboarding() },
]
// Tab cũ của trang Người dùng, nay là tab trong Kiểm soát truy cập (link/bookmark cũ vẫn tới đúng chỗ).
const LEGACY_ADMIN_TABS = { admin: 'admins', invitations: 'invitations' }

function userTile(filters) {
  if (filters.status === 'active' && !filters.email_verified) return 'active'
  if (filters.status === 'inactive,banned') return 'restricted'
  if (filters.email_verified === 'false' && !filters.status) return 'unverified'
  return filters.status || filters.email_verified ? '' : 'all'
}

/**
 * Danh sách ứng viên (`scope="accounts"`) hoặc khu nhà tuyển dụng (`scope="recruiters"`): danh
 * sách NTD, hàng chờ xác thực và xác minh tên miền trên tab `?tab=` mà menu link tới.
 */
export default function AdminAccountManagement({ scope = 'accounts' }) {
  const recruiterScope = scope === 'recruiters'
  const apiScope = recruiterScope ? 'recruiters' : 'users'
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const list = useListParams({ keys: LIST_KEYS })
  const { filters } = list

  const accountTab = recruiterScope ? 'employer' : 'candidate'
  const tabKeys = recruiterScope ? [accountTab, 'verification', 'domain-verification'] : [accountTab]
  const requestedTab = searchParams.get('tab') || accountTab
  const activeTab = tabKeys.includes(requestedTab) ? requestedTab : accountTab
  // Trang này chỉ quản lý ứng viên và NTD; superuser mở link tab quản trị cũ được chuyển sang Kiểm soát truy cập.
  const legacyTab = !recruiterScope && isSuperuser ? LEGACY_ADMIN_TABS[requestedTab] : undefined
  const invalidTab = searchParams.has('tab') && requestedTab !== activeTab && !legacyTab

  const pageSize = pageSizeFromQuery(searchParams)
  const [selected, setSelected] = useState(null)
  const [editing, setEditing] = useState(null)
  const params = useMemo(() => accountApiParams(apiScope, list.params, pageSize), [apiScope, list.params, pageSize])
  const summaryParams = useMemo(() => ({ scope: apiScope }), [apiScope])
  const live = useRealtimeOpen()
  const summaryQuery = useQuery({
    queryKey: adminAccountKeys.summary(summaryParams),
    queryFn: ({ signal }) => getAdminAccountSummary(summaryParams, { signal }),
  })
  const domainSummaryQuery = useQuery({
    queryKey: adminCompanyDomainClaimKeys.summary,
    queryFn: ({ signal }) => getAdminCompanyDomainClaimSummary({ signal }),
    enabled: recruiterScope,
    refetchInterval: live ? false : 10_000,
    refetchOnWindowFocus: 'always',
    staleTime: 0,
  })
  const accountsQuery = useQuery({
    queryKey: adminAccountKeys.list(params),
    queryFn: ({ signal }) => getAdminAccounts(params, { signal }),
    enabled: activeTab === accountTab && !legacyTab,
    placeholderData: keepPreviousData,
  })

  useEffect(() => {
    if (!invalidTab) return
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('tab')
      return next
    }, { replace: true })
  }, [invalidTab, setSearchParams])

  if (legacyTab) return <Navigate replace to={adminPath(`/bao-mat/kiem-soat-truy-cap?tab=${legacyTab}`)} />

  const summary = summaryQuery.data || {}
  const tileCount = (value) => (summaryQuery.data ? formatNumber(value || 0) : undefined)
  const rows = accountsQuery.data?.results || []

  const changeTab = (key) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    if (key === accountTab) next.delete('tab')
    else {
      next.set('tab', key)
      ACCOUNT_QUERY_KEYS.forEach((queryKey) => next.delete(queryKey))
    }
    if (key !== 'verification') {
      Object.values(VERIFICATION_QUERY_KEYS).forEach((queryKey) => next.delete(queryKey))
      next.delete('company')
    }
    return next
  })

  const changePageSize = (size) => setSearchParams((current) => {
    const next = new URLSearchParams(current)
    if (size === PAGE_SIZES[0]) next.delete('page_size')
    else next.set('page_size', String(size))
    next.delete('page')
    return next
  })

  const selectQuick = (value) => {
    if (recruiterScope) return list.set({ next_action: value })
    return list.set({
      has_active_session: '',
      status: filters.status === 'pending' ? '' : filters.status,
      ...USER_CHIPS.find((chip) => chip.value === value)?.filters,
    })
  }
  const quickValue = recruiterScope
    ? (RECRUITER_CHIPS.some((chip) => chip.value === filters.next_action) ? filters.next_action : '')
    : USER_CHIPS.find((chip) => Object.entries(chip.filters).every(([key, value]) => filters[key] === value))?.value || ''

  const tiles = recruiterScope
    ? {
        ariaLabel: m.admin_recruiter_list_tiles_aria(),
        value: activeRecruiterSegment(filters),
        onChange: (key) => list.set(applyRecruiterSegment(filters, key || 'all')),
        items: RECRUITER_SEGMENTS.map((segment) => ({
          key: segment.key,
          value: segment.key,
          label: segment.label,
          icon: SEGMENT_ICONS[segment.key],
          count: tileCount(segment.count(summary)),
        })),
      }
    : {
        ariaLabel: m.admin_account_list_tiles_aria(),
        value: userTile(filters),
        onChange: (kind) => list.set({ status: '', email_verified: '', company_state: '', ...USER_TILE_FILTERS[kind || 'all'] }),
        items: USER_TILES.map((tile) => ({ ...tile, key: tile.value, count: tileCount(summary.by_role?.candidate?.[tile.metric]) })),
      }

  const listOrigin = {
    origin: {
      pathname: location.pathname,
      search: location.search,
      label: recruiterScope ? 'Danh sách nhà tuyển dụng' : 'Danh sách ứng viên',
    },
  }
  const openDetail = (account, tab = '') => {
    const base = recruiterScope || account.role === 'employer' ? '/nha-tuyen-dung' : '/tai-khoan'
    navigate(`${adminPath(`${base}/${account.public_id}`)}${tab ? `?tab=${tab}` : ''}`, { state: listOrigin })
  }
  const stepQuickView = (offset) => {
    const index = rows.findIndex((row) => row.public_id === selected?.public_id)
    const next = rows[(index + offset + rows.length) % rows.length]
    if (next) setSelected(next)
  }
  const canManageAccount = (account) => isSuperuser || account.role !== 'admin'

  const content = {
    verification: <VerificationQueuePanel />,
    'domain-verification': <AdminCompanyDomainReview />,
  }[activeTab] ?? (
    <AccountList
      recruiterOnly={recruiterScope}
      list={list}
      tiles={tiles}
      quick={{ quickItems: recruiterScope ? RECRUITER_CHIPS : USER_CHIPS, quickValue, onQuick: selectQuick }}
      query={accountsQuery}
      pageSize={pageSize}
      onPageSizeChange={recruiterScope ? changePageSize : undefined}
      originState={listOrigin}
      actions={{
        onQuickView: setSelected,
        onOpenDetail: openDetail,
        onEdit: setEditing,
        onSecurity: (account) => openDetail(account, 'security'),
        canEdit: canManageAccount,
        canManageSecurity: canManageAccount,
      }}
    />
  )

  return (
    <>
      {recruiterScope && (
        <Tabs
          ariaLabel={m.admin_account_mgmt_tabs_aria()}
          value={activeTab}
          onChange={changeTab}
          items={[
            { value: accountTab, label: m.admin_account_mgmt_tab_recruiters(), count: tileCount(summary.totals?.total) },
            { value: 'verification', label: m.admin_account_mgmt_tab_verification(), count: summary.verification?.pending || undefined },
            { value: 'domain-verification', label: m.admin_account_mgmt_tab_domain(), count: domainSummaryQuery.data?.manual_pending || undefined },
          ]}
        />
      )}
      {content}
      <AccountQuickSheet
        account={selected}
        onClose={() => setSelected(null)}
        onOpenDetail={openDetail}
        onStep={recruiterScope && rows.length > 1 ? stepQuickView : undefined}
        originState={listOrigin}
        recruiterScope={recruiterScope}
      />
      <AccountEditDialog
        account={editing}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          setEditing(null)
          setSelected((current) => (current?.public_id === updated.public_id ? updated : current))
        }}
      />
    </>
  )
}
