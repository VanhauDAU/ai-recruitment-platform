import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import {
  applicationKeys,
  getApplicationHistory,
  getRecruiterApplicationPage,
  getRecruiterApplicationSnapshot,
  getRecruiterApplicationSummary,
  replaceApplicationInPage,
} from '@/entities/application/application'
import { campaignKeys, getCampaignOptions } from '@/entities/campaign/campaign'
import { getEmployerJobPage, jobKeys } from '@/entities/job/job'
import { useSiteSettings } from '@/entities/system/site-settings'
import { DRAWER_TABS, findCachedApplication } from './application-workspace'

export const PAGE_SIZE = 20
const EMPTY_SET = new Set()
const LIST_SCOPE = applicationKeys.recruiterLists()[1]
// Bộ lọc của danh sách, bản đếm, xuất CSV và xóa hàng loạt (không gồm sắp xếp, trang).
const FILTER_KEYS = ['campaign', 'job', 'status', 'scope', 'q', 'candidate']

/** The cached row of `publicId` from any list page or Kanban column, kept in sync with the cache. */
function useCachedApplication(publicId) {
  const queryClient = useQueryClient()
  const cache = queryClient.getQueryCache()
  // Chỉ nghe kết quả mới của danh sách/cột Kanban; sự kiện "added" phát ra ngay lúc
  // component khác dựng query trong render và không được làm workspace render lại.
  const subscribe = useCallback((notify) => cache.subscribe((event) => {
    if (event.type === 'updated' && event.query.queryKey[1] === LIST_SCOPE) notify()
  }), [cache])
  return useSyncExternalStore(subscribe, () => (publicId ? findCachedApplication(queryClient, publicId) : null))
}

/** URL-driven state and server data of the applications workspace. */
export default function useApplicationWorkspace() {
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const rankingEnabled = useSiteSettings().settings.ai_application_ranking_enabled === true
  const [campaignMenuOpened, setCampaignMenuOpened] = useState(false)
  // Hồ sơ đang được chọn để thao tác hàng loạt, gắn với trang đang xem: đổi bộ lọc
  // hay trang thì lựa chọn cũ không còn áp dụng.
  const [selection, setSelection] = useState({ list: '', ids: new Set() })

  const filters = useMemo(
    () => Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) || ''])),
    [searchParams],
  )
  const filterParams = useMemo(
    () => Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    [filters],
  )
  // "Phù hợp nhất" đã lưu trong URL không còn hiệu lực khi tính năng tắt.
  const rawOrdering = searchParams.get('ordering') || ''
  const ordering = rawOrdering === 'ai_match' && !rankingEnabled ? '' : rawOrdering
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1)
  const view = searchParams.get('view') === 'kanban' && filters.job ? 'kanban' : 'list'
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
  // Tin của chiến dịch đang lọc (kể cả tin đã đóng vì hồ sơ cũ vẫn thuộc về chúng).
  const jobParams = useMemo(() => ({ page_size: 100, ...(filters.campaign ? { campaign: filters.campaign } : {}) }), [filters.campaign])
  const jobsQuery = useQuery({
    queryKey: jobKeys.employerList(jobParams),
    queryFn: () => getEmployerJobPage(jobParams),
    staleTime: 60_000,
  })
  const campaignsQuery = useQuery({
    queryKey: campaignKeys.options,
    queryFn: getCampaignOptions,
    enabled: campaignMenuOpened || Boolean(filters.campaign),
    staleTime: 60_000,
  })
  const jobOptions = useMemo(
    () => (jobsQuery.data?.results || []).map((job) => ({ value: job.public_id, label: job.title })),
    [jobsQuery.data],
  )
  const campaignOptions = useMemo(
    () => (campaignsQuery.data || []).map((item) => ({ value: item.public_id, label: item.name })),
    [campaignsQuery.data],
  )

  const applications = useMemo(() => listQuery.data?.results || [], [listQuery.data])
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
  const historyQuery = useQuery({
    queryKey: applicationKeys.history(selectedPublicId),
    queryFn: () => getApplicationHistory(selectedPublicId),
    enabled: Boolean(selectedPublicId),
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
  const checked = selection.list === listKey ? selection.ids : EMPTY_SET
  const setChecked = (update) => setSelection({
    list: listKey,
    ids: typeof update === 'function' ? update(checked) : update,
  })

  function updateParams(mutate, options = { replace: true }) {
    const next = new URLSearchParams(searchParams)
    mutate(next)
    setSearchParams(next, options)
  }

  const openApplication = (application, tab) => updateParams((next) => {
    next.set('application', application.public_id)
    if (tab && tab !== 'info') next.set('tab', tab)
    else next.delete('tab')
  }, selectedPublicId
    // Chuyển hồ sơ trong drawer không thêm mục lịch sử; mở drawer thì có, để nút Back đóng lại.
    ? { replace: true, state: location.state }
    : { state: { applicationDrawer: true } })

  function closeApplication() {
    if (location.state?.applicationDrawer) navigate(-1)
    else updateParams((next) => ['application', 'tab'].forEach((key) => next.delete(key)))
  }

  const siblingIndex = applications.findIndex((item) => item.public_id === selectedPublicId)
  const sibling = (offset) => (view === 'list' && siblingIndex >= 0 ? applications[siblingIndex + offset] : undefined)

  const setListFilters = (values) => updateParams((next) => {
    Object.entries(values).forEach(([key, value]) => {
      if (value) next.set(key, value)
      else next.delete(key)
    })
    if (Object.hasOwn(values, 'job') && !values.job) next.delete('view')
    next.delete('page')
  })

  return {
    view,
    filters,
    filterParams,
    ordering: ordering || 'newest',
    page,
    pageSize: PAGE_SIZE,
    rankingEnabled,
    listQuery,
    applications,
    applicationCount: listQuery.data?.count || 0,
    summary: summaryQuery.data,
    jobOptions,
    jobOptionsLoading: jobsQuery.isPending,
    campaignOptions,
    campaignOptionsLoading: campaignsQuery.isFetching,
    loadCampaignOptions: () => setCampaignMenuOpened(true),
    hasFilters: FILTER_KEYS.some((key) => filters[key]),
    selectedPublicId,
    selectedApplication,
    activeTab,
    snapshotQuery,
    historyQuery,
    checked,
    setChecked,
    setListFilters,
    setView: (next) => updateParams((params) => {
      if (next === 'kanban') params.set('view', 'kanban')
      else params.delete('view')
      params.delete('page')
    }),
    clearFilters: () => updateParams((next) => {
      [...FILTER_KEYS, 'page', 'view'].forEach((key) => next.delete(key))
    }),
    changePage: (nextPage) => updateParams((next) => {
      if (nextPage > 1) next.set('page', String(nextPage))
      else next.delete('page')
    }),
    openApplication,
    closeApplication,
    setTab: (tab) => updateParams((next) => {
      if (tab === 'info') next.delete('tab')
      else next.set('tab', tab)
    }, { replace: true, state: location.state }),
    previousApplication: sibling(-1),
    nextApplication: sibling(1),
    position: siblingIndex >= 0 ? (page - 1) * PAGE_SIZE + siblingIndex + 1 : 0,
  }
}
