import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  applicationKeys,
  getApplicationCvFile,
  getRecruiterApplicationPage,
  getRecruiterApplicationSnapshot,
  getRecruiterApplicationSummary,
  replaceApplicationInPage,
} from '@/entities/application/application'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import { getEmployerJobPage, jobKeys } from '@/entities/job/job'
import { useSiteSettings } from '@/entities/system/site-settings'
import { useListParams } from '@/shared/hooks/use-list-params'
import { DRAWER_TABS } from './application-workspace'
import useCachedApplication from './use-cached-application'

export const PAGE_SIZE = 20
// Bộ lọc của danh sách, bản đếm, xuất Excel và xóa hàng loạt (không gồm sắp xếp, trang).
const FILTER_KEYS = ['campaign', 'job', 'status', 'scope', 'q', 'candidate']
const EMPTY = []
// Kiểu xem chọn lần trước: mở trang không có `?view=` (từ menu, từ một tin) thì dùng lại; chưa
// chọn lần nào thì mặc định Kanban.
const VIEW_STORAGE_KEY = 'procv_employer_applications_view'

function storedView() {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'kanban'
  } catch {
    return 'kanban'
  }
}

function rememberView(view) {
  try {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view)
  } catch {
    // Trình duyệt chặn bộ nhớ: kiểu xem vẫn theo URL, chỉ không nhớ lần sau.
  }
}

/**
 * Trạng thái trên URL và dữ liệu của trang hồ sơ: bộ lọc/tìm/sắp xếp/trang qua
 * `useListParams`; kiểu xem (`view`) và hồ sơ đang mở (`application`, `tab`) là tham số
 * riêng, không đưa danh sách về trang 1.
 */
export default function useApplicationWorkspace() {
  const list = useListParams({ keys: [...FILTER_KEYS, 'ordering'] })
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const { filters, page } = list
  // Hồ sơ đang được chọn để thao tác hàng loạt, gắn với trang đang xem: đổi bộ lọc
  // hay trang thì lựa chọn cũ không còn áp dụng.
  const [selection, setSelection] = useState({ list: '', keys: EMPTY })

  const filterParams = useMemo(
    () => Object.fromEntries(FILTER_KEYS.filter((key) => filters[key]).map((key) => [key, filters[key]])),
    [filters],
  )
  // "Phù hợp nhất" đã lưu trong URL không còn hiệu lực khi tính năng tắt.
  const ordering = filters.ordering === 'ai_match' && !rankingEnabled ? '' : filters.ordering
  const urlView = searchParams.get('view')
  // Liên kết mang lọc trạng thái/nhóm (Kanban không có hai lọc này) thì mở bảng để giữ đúng lọc.
  const view = urlView === 'kanban' || urlView === 'list'
    ? urlView
    : filters.status || filters.scope ? 'list' : storedView()
  const selectedPublicId = searchParams.get('application') || ''
  const activeTab = DRAWER_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'info'

  const listParams = useMemo(() => ({
    ...filterParams,
    ...(ordering ? { ordering } : {}),
    ...(page > 1 ? { page } : {}),
    page_size: PAGE_SIZE,
  }), [filterParams, ordering, page])
  const listQuery = useQuery({
    queryKey: applicationKeys.recruiterList(listParams),
    queryFn: () => getRecruiterApplicationPage(listParams),
    enabled: view === 'list',
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: applicationKeys.recruiterSummary(filterParams),
    queryFn: () => getRecruiterApplicationSummary(filterParams),
    placeholderData: keepPreviousData,
  })
  // Cùng khóa với EmployerJobSelect của thanh lọc: tên tin cho chip phạm vi không gọi thêm.
  const jobParams = useMemo(() => ({ page_size: 100, ...(filters.campaign ? { campaign: filters.campaign } : {}) }), [filters.campaign])
  const jobsQuery = useQuery({
    queryKey: jobKeys.employerList(jobParams),
    queryFn: () => getEmployerJobPage(jobParams),
    enabled: Boolean(filters.job),
    staleTime: 60_000,
  })
  const campaignsQuery = useQuery({
    queryKey: campaignKeys.options,
    queryFn: getCampaignOptions,
    staleTime: 60_000,
  })
  const campaignOptions = useMemo(
    () => (Array.isArray(campaignsQuery.data) ? campaignsQuery.data : []).map((item) => ({ value: item.public_id, label: item.name })),
    [campaignsQuery.data],
  )

  const applications = useMemo(() => listQuery.data?.results || EMPTY, [listQuery.data])
  const cachedApplication = useCachedApplication(selectedPublicId)
  const selectedApplication = applications.find((item) => item.public_id === selectedPublicId) || cachedApplication

  // The snapshot is immutable and every fetch is audited (and may mark the
  // application viewed), so it is never refetched in the background.
  const snapshotQuery = useQuery({
    queryKey: applicationKeys.recruiterSnapshot(selectedPublicId),
    queryFn: () => getRecruiterApplicationSnapshot(selectedPublicId),
    enabled: Boolean(selectedPublicId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  // An uploaded file is known from the list row, so its download starts together
  // with the snapshot instead of after it (same query the CV viewer reads).
  useQuery({
    queryKey: applicationKeys.cvFile(selectedPublicId),
    queryFn: () => getApplicationCvFile(selectedPublicId),
    enabled: Boolean(selectedPublicId && selectedApplication?.submitted_cv_has_file),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  // Opening a new CV marks it viewed server-side: mirror that locally
  // instead of refetching the whole list.
  const snapshotStatus = snapshotQuery.data?.status
  useEffect(() => {
    if (snapshotStatus !== 'viewed' || !selectedPublicId) return
    let changed = false
    queryClient.setQueriesData({ queryKey: applicationKeys.recruiterLists() }, (data) => {
      const item = data?.results?.find((row) => row.public_id === selectedPublicId)
      if (item?.status !== 'submitted') return data
      changed = true
      return replaceApplicationInPage(data, { public_id: selectedPublicId, status: 'viewed' })
    })
    if (!changed) return
    queryClient.invalidateQueries({ queryKey: applicationKeys.history(selectedPublicId) })
    queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterUnreadCount() })
    queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterSummary() })
    queryClient.invalidateQueries({ queryKey: applicationKeys.recruiterKanban() })
  }, [queryClient, selectedPublicId, snapshotStatus])

  const listKey = JSON.stringify(listParams)
  const selectedKeys = selection.list === listKey ? selection.keys : EMPTY

  function updateParams(mutate, options = { replace: true }) {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, options)
  }

  const openApplication = (application, tab) => updateParams((next) => {
    next.set('application', application.public_id)
    next.delete('stage')
    if (tab && tab !== 'info') next.set('tab', tab)
    else next.delete('tab')
  }, selectedPublicId
    // Chuyển hồ sơ trong drawer không thêm mục lịch sử; mở drawer thì có, để nút Back đóng lại.
    ? { replace: true, state: location.state }
    : { state: { applicationDrawer: true } })

  function closeApplication() {
    if (location.state?.applicationDrawer) navigate(-1)
    else updateParams((next) => ['application', 'tab', 'stage'].forEach((key) => next.delete(key)))
  }

  const siblingIndex = applications.findIndex((item) => item.public_id === selectedPublicId)
  const sibling = (offset) => (view === 'list' && siblingIndex >= 0 ? applications[siblingIndex + offset] : undefined)
  const jobTitle = (jobsQuery.data?.results || []).find((job) => job.public_id === filters.job)?.title

  return {
    view,
    filters,
    filterParams,
    search: list.search,
    setSearch: list.setSearch,
    ordering,
    setOrdering: list.setOrdering,
    page,
    pageSize: PAGE_SIZE,
    rankingEnabled,
    listQuery,
    applications,
    applicationCount: listQuery.data?.count || 0,
    summary: summaryQuery.data,
    campaignOptions,
    campaignOptionsLoading: campaignsQuery.isPending,
    // Tên hiện trên chip phạm vi; chưa tải xong thì chip đọc nhãn chung.
    scopeNames: {
      job: jobTitle || applications.find((item) => item.job === filters.job)?.job_title || '',
      campaign: campaignOptions.find((item) => item.value === filters.campaign)?.label || '',
      candidate: filters.candidate ? applications[0]?.candidate_name || '' : '',
    },
    hasFilters: FILTER_KEYS.some((key) => filters[key]),
    selectedPublicId,
    selectedApplication,
    activeTab,
    selectedKeys,
    setSelectedKeys: (keys) => setSelection({ list: listKey, keys }),
    setListFilters: list.set,
    // Kanban đã chia cột theo trạng thái nên bỏ ô trạng thái/"Cần chú ý" khi chuyển sang.
    setView: (next) => {
      const nextView = next === 'kanban' ? 'kanban' : 'list'
      rememberView(nextView)
      list.set(nextView === 'kanban' ? { view: nextView, status: '', scope: '' } : { view: nextView })
    },
    clearFilters: list.clear,
    changePage: list.setPage,
    openApplication,
    closeApplication,
    setTab: (tab) => updateParams((next) => {
      next.delete('stage')
      if (tab === 'info') next.delete('tab')
      else next.set('tab', tab)
    }, { replace: true, state: location.state }),
    previousApplication: sibling(-1),
    nextApplication: sibling(1),
    position: siblingIndex >= 0 ? (page - 1) * PAGE_SIZE + siblingIndex + 1 : 0,
  }
}
