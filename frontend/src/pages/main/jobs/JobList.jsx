import { useEffect, useMemo, useRef, useState } from 'react'
import { FilterIcon } from 'lucide-react'
import { useLoginPrompt } from '@/features/common/account/auth'
import { CreateJobAlertModal } from '@/features/main/job/manage-job-alerts'
import { message } from '@/shared/lib/toast'
import { useSession } from '@/entities/account/session'
import { useHideOnScroll } from '@/shared/hooks/use-hide-on-scroll'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { useDocumentMetadata } from '@/shared/hooks/use-document-metadata'
import {
  buildCategoryTree,
  formatNumber,
  nodeCheckState,
  selectedLeafSet,
  toggleCategoryIds,
} from '@/entities/job/job'
import JobEmptyExtras from './ui/JobEmptyExtras'
import JobFilterSidebar from './ui/JobFilterSidebar'
import JobListFooter from './ui/JobListFooter'
import JobListHeader from './ui/JobListHeader'
import JobListOverlays from './ui/JobListOverlays'
import JobQuickView from './ui/JobQuickView'
import JobResults from './ui/JobResults'
import JobSearchBar from './ui/JobSearchBar'
import LocationMergeNotice from './ui/LocationMergeNotice'
import PlacementBanner from './ui/PlacementBanner'
import QuickExplore from './ui/QuickExplore'
import RelatedSearchesCard from './ui/RelatedSearchesCard'
import useJobListData from './model/use-job-list-data'
import useInlineJobRecommendations from './model/use-inline-job-recommendations'
import useJobListFilters from './model/use-job-list-filters'
import useDidYouMean from './model/use-did-you-mean'
import useHanoiJobSuggestion from './model/use-hanoi-job-suggestion'
import useJobLocationData from './model/use-job-location-data'
import useJobSidebarData from './model/use-job-sidebar-data'
import { formatLocationGroups, locationDisplayName } from './lib/job-list-params'
import { relatedCategoryChips, relatedSearchTerms } from './lib/related-terms'
import { buildJobListTitle } from './lib/job-page-title'
import { buildJobAlertPrefill } from './lib/job-alert-prefill'
import './ui/job-list.css'
import { getIntlLocale } from '@/shared/config/i18n'

export default function JobList() {
  const [expandedGroups, setExpandedGroups] = useState({})
  const [showAllGroups, setShowAllGroups] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false)
  const [quickViewJob, setQuickViewJob] = useState(null)
  const [dismissedNotice, setDismissedNotice] = useState(null)
  const [noticeExpanded, setNoticeExpanded] = useState(false)
  const [createAlertOpen, setCreateAlertOpen] = useState(false)
  const searchBoxRef = useRef(null)
  const shortcutScrollerRef = useRef(null)
  const [canScrollShortcutsLeft, setCanScrollShortcutsLeft] = useState(false)
  const [canScrollShortcutsRight, setCanScrollShortcutsRight] = useState(false)
  const { isAuthenticated, loading: sessionLoading, user } = useSession()
  const { promptLogin } = useLoginPrompt()
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  const { categories, demandCounts, industries, provinces, sidebarLoading } = useJobSidebarData()
  const filters = useJobListFilters(provinces)
  const {
    expYears, hasFilters, keyword, ordering, page,
    searchBy, searchParamKeyword, searchParams,
    selectedCategories, selectedLocations,
  } = filters
  const { count, loading, rankingSeed, results } = useJobListData(searchParams)
  const inlineRecommendations = useInlineJobRecommendations({
    enabled: !loading
      && isAuthenticated
      && user?.role === 'candidate'
      && user?.job_preferences_configured,
    excludedJobIds: results.map((job) => job.public_id),
    page,
    rankingSeed,
  })

  // Thanh tìm kiếm sticky né header (header tự ẩn khi cuộn xuống); sidebar dính ngay dưới nó.
  const headerVisible = useHideOnScroll()
  const searchTop = headerVisible ? 64 : 0
  const sidebarTop = searchTop + 76

  const selectedLocationKey = selectedLocations.join(',')
  const { selectedLocationGroups, suggestedWards } = useJobLocationData(
    selectedLocations,
    selectedLocationKey,
    provinces,
  )
  const hanoiSuggest = useHanoiJobSuggestion(
    searchParams,
    provinces,
    selectedLocations.length > 0,
  )

  const categoryTree = useMemo(() => buildCategoryTree(categories), [categories])
  const { groups, childrenOf } = categoryTree
  // Tập lá đang chọn -> để cha/con trong bộ lọc hiển thị checked/indeterminate đúng.
  const selectedLeaves = useMemo(
    () => selectedLeafSet(selectedCategories, categoryTree.leavesUnder),
    [selectedCategories, categoryTree],
  )
  const categoryCheckState = (id) => nodeCheckState(id, selectedLeaves, categoryTree.leavesUnder)
  const toggleCategory = (id) => filters.setCommaParam('cat', toggleCategoryIds(id, selectedCategories, categoryTree))

  // "Khám phá nhanh" là lối vào duyệt việc, không phải một phần của kết quả:
  // ẩn khi user đã gõ từ khoá (đã biết rõ muốn gì), còn lọc theo địa điểm/ngành
  // vẫn là duyệt nên giữ lại. Không có ngành nghề nào thì cũng không có gì để gợi ý.
  const showQuickExplore = !searchParamKeyword && (sidebarLoading || groups.length > 0)

  useEffect(() => {
    const el = shortcutScrollerRef.current
    if (!el) return undefined
    updateShortcutScrollState()
    el.addEventListener('scroll', updateShortcutScrollState, { passive: true })
    window.addEventListener('resize', updateShortcutScrollState)
    return () => {
      el.removeEventListener('scroll', updateShortcutScrollState)
      window.removeEventListener('resize', updateShortcutScrollState)
    }
    // showQuickExplore: scroller unmount/mount lại thì phải gắn lại listener.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sidebarLoading, groups.length, showQuickExplore])

  const didYouMean = useDidYouMean({ keyword: searchParamKeyword, searchBy, empty: !loading && results.length === 0 })

  // Dropdown gợi ý là UI cục bộ của trang: đóng nó mỗi khi một tìm kiếm được chạy.
  function runSearch(nextKeyword, by) {
    setDropdownOpen(false)
    filters.runSearch(nextKeyword, by)
  }

  function handleDropdownSelect(nextKeyword, by) {
    setDropdownOpen(false)
    filters.handleDropdownSelect(nextKeyword, by)
  }

  function openLocationPicker() {
    document.querySelector('#job-location-filter > button')?.click()
  }

  function jumpToResults() {
    document.getElementById('job-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function updateShortcutScrollState() {
    const el = shortcutScrollerRef.current
    if (!el) return
    setCanScrollShortcutsLeft(el.scrollLeft > 4)
    setCanScrollShortcutsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }

  function scrollShortcuts(direction) {
    shortcutScrollerRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' })
  }

  function saveFilter() {
    if (!isAuthenticated) {
      // Đăng nhập xong lưu luôn bộ lọc vừa bấm, người dùng ở nguyên trang.
      promptLogin(() => {
        filters.persistFilter()
        message.success('Đăng nhập thành công. Đã lưu bộ lọc.')
      })
      return
    }
    filters.persistFilter()
    message.success('Đã lưu bộ lọc hiện tại')
  }

  function createJobAlert() {
    if (sessionLoading || (isAuthenticated && user?.role !== 'candidate')) return
    if (!isAuthenticated) {
      promptLogin(() => setCreateAlertOpen(true))
      return
    }
    setCreateAlertOpen(true)
  }

  const jobAlertInitialValues = useMemo(
    () => buildJobAlertPrefill({ provinces, searchParams, selectedLocationGroups }),
    [provinces, searchParams, selectedLocationGroups],
  )
  const canCreateJobAlert = !sessionLoading && (!isAuthenticated || user?.role === 'candidate')

  const catChain = (() => {
    if (selectedCategories.length !== 1) return []
    const byId = Object.fromEntries(categories.map((category) => [category.id, category]))
    const chain = []
    let current = byId[selectedCategories[0]]
    while (current) {
      chain.unshift(current)
      current = byId[current.parent]
    }
    return chain
  })()
  const catName = catChain.at(-1)?.name || null

  const singleProvince = selectedLocationGroups.length === 1 ? selectedLocationGroups[0].province : null
  const showMergeNotice = singleProvince && dismissedNotice !== singleProvince.id
  const provName = singleProvince ? singleProvince.name.charAt(0).toLowerCase() + singleProvince.name.slice(1) : ''
  const mergedFrom = singleProvince?.merged_from || []
  const selectedWardNames = selectedLocationGroups.flatMap((group) => (
    group.allProvince ? [] : group.wards.map(locationDisplayName)
  ))
  const locationSummary = formatLocationGroups(selectedLocationGroups)
  const fullLocationSummary = formatLocationGroups(selectedLocationGroups, { maxGroups: Infinity, maxWards: Infinity })
  const locationContext = locationSummary ? `tại ${locationSummary} mới (sau sáp nhập)` : ''
  const fullLocationContext = fullLocationSummary ? `tại ${fullLocationSummary} mới (sau sáp nhập)` : ''
  const searchLabel = searchParams.get('search') || ''
  const contextLabel = searchLabel || catName || locationContext
  const fullContextLabel = searchLabel || catName || fullLocationContext
  const isLocationContext = !searchLabel && !catName && Boolean(locationContext)
  const updateLabel = `[Update ${new Date().toLocaleDateString(getIntlLocale())}]`
  const pageTitle = buildJobListTitle({
    count: formatNumber(count),
    contextLabel: searchLabel || catName || (locationSummary ? `tại ${locationSummary}` : ''),
    loading,
  })

  useDocumentMetadata(
    {
      title: pageTitle,
      description: fullContextLabel
        ? `Tìm việc làm ${fullContextLabel} mới nhất trên ProCV.`
        : 'Tìm kiếm việc làm mới nhất theo ngành nghề, địa điểm và kinh nghiệm trên ProCV.',
      canonicalPath: window.location.pathname,
    },
  )

  const wardSuggestionInsertIndex = useMemo(() => {
    if (results.length < 3) return 1
    const min = Math.max(1, Math.floor(results.length * 0.35))
    const max = Math.max(min, Math.floor(results.length * 0.7))
    const hash = selectedLocationKey.split('').reduce((sum, char) => sum + char.charCodeAt(0), results.length)
    return min + (hash % (max - min + 1))
  }, [selectedLocationKey, results.length])

  // Khối chèn giữa danh sách (kiểu TopCV): banner sau tin thứ 5, "Ứng viên cũng
  // tìm kiếm" sau tin thứ 10; né vị trí card gợi ý phường/xã nếu trùng.
  const relatedTerms = useMemo(
    () => relatedSearchTerms(categories, selectedCategories),
    [categories, selectedCategories],
  )
  const relatedCategories = useMemo(
    () => relatedCategoryChips(categories, selectedCategories),
    [categories, selectedCategories],
  )
  const insertAfter = {}
  if (results.length > 2) {
    const bannerIndex = Math.min(5, results.length)
    insertAfter[bannerIndex] = <PlacementBanner placement="job_list_inline" />
    if (relatedTerms.length) {
      let termsIndex = Math.min(10, results.length)
      if (termsIndex === bannerIndex || termsIndex === wardSuggestionInsertIndex) termsIndex -= 1
      if (termsIndex > 0 && termsIndex !== bannerIndex) {
        insertAfter[termsIndex] = <RelatedSearchesCard terms={relatedTerms} onSelect={handleDropdownSelect} />
      }
    }
  }

  const openAllCategories = () => {
    setShowAllGroups(true)
    document.getElementById('cat-filter')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const inlineQuickView = quickViewJob && isDesktop
  const activeFilterCount = hasFilters
    ? [...searchParams.keys()].filter((key) => !['search', 'search_by', 'page', 'ordering'].includes(key)).length
    : 0

  // Dùng lại cho cả cột dính (desktop) và drawer lọc (mobile).
  const filterSidebar = (
    <JobFilterSidebar
      categoryCheckState={categoryCheckState}
      childrenOf={childrenOf}
      demandCounts={demandCounts}
      expandedGroups={expandedGroups}
      expYears={expYears}
      groups={groups}
      hasFilters={hasFilters}
      industries={industries}
      onApplyCustomSalary={filters.applyCustomSalary}
      onClearFilters={filters.clearFilters}
      onSaveFilter={saveFilter}
      onSalaryChange={filters.onSalaryChange}
      onSetCommaParam={filters.setCommaParam}
      onSetExpandedGroups={setExpandedGroups}
      onSetSalaryFrom={filters.setSalaryFrom}
      onSetSalaryTo={filters.setSalaryTo}
      onSetShowAllGroups={setShowAllGroups}
      onToggleCategory={toggleCategory}
      onToggleExperienceYears={filters.toggleExperienceYears}
      onUpdateParams={filters.updateParams}
      salaryFrom={filters.salaryFrom}
      salaryKey={filters.salaryKey}
      salaryTo={filters.salaryTo}
      searchParams={searchParams}
      showAllGroups={showAllGroups}
      sidebarLoading={sidebarLoading}
      sidebarTop={sidebarTop}
    />
  )

  const hanoiChip = !selectedLocations.length && hanoiSuggest?.count > 0 ? (
    <button
      type="button"
      onClick={() => filters.setLocationParam([hanoiSuggest.id])}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-[13px] text-gray-700 transition hover:border-[var(--brand-primary)]"
    >
      Có <b>{formatNumber(hanoiSuggest.count)}</b> việc làm tại Hà Nội.
      <span className="font-semibold text-[var(--brand-primary)]">Xem ngay →</span>
    </button>
  ) : null

  return (
    <div>
      <JobSearchBar
        categories={categories}
        dropdownOpen={dropdownOpen}
        keyword={keyword}
        onCategoryChange={(ids) => filters.setCommaParam('cat', ids)}
        onDropdownClose={() => setDropdownOpen(false)}
        onDropdownOpen={() => setDropdownOpen(true)}
        onDropdownSelect={handleDropdownSelect}
        onKeywordChange={filters.handleKeywordChange}
        onLocationChange={filters.setLocationParam}
        onRunSearch={runSearch}
        onSearchByChange={(by) => filters.updateParams({ search_by: by === 'title' ? null : by })}
        searchBoxRef={searchBoxRef}
        searchBy={searchBy}
        searchTop={searchTop}
        selectedCategories={selectedCategories}
        selectedLocationLabel={locationSummary || (selectedLocations.length ? 'Đang tải địa điểm...' : '')}
        selectedLocations={selectedLocations}
      />

      <div className="max-w-6xl mx-auto px-4 py-4">
        <JobListHeader
          catChain={catChain}
          activeSearchKeyword={searchLabel}
          contextLabel={contextLabel}
          count={count}
          canCreateJobAlert={canCreateJobAlert}
          fullContextLabel={fullContextLabel}
          fullLocationSummary={fullLocationSummary}
          hasSelectedLocation={selectedLocations.length > 0}
          isLocationContext={isLocationContext}
          loading={loading}
          locationSummary={locationSummary}
          onCategorySelect={(id) => filters.setCommaParam('cat', [id])}
          onJumpToResults={jumpToResults}
          onCreateJobAlert={createJobAlert}
          onLocationPickerOpen={openLocationPicker}
          onSuggestedLocationSelect={filters.selectSuggestedLocation}
          searchSuggestion={keyword.trim()}
          updateLabel={updateLabel}
        />


        {showQuickExplore && (
          <QuickExplore
            canScrollLeft={canScrollShortcutsLeft}
            canScrollRight={canScrollShortcutsRight}
            expYears={expYears}
            groups={groups}
            onOpenAllCategories={openAllCategories}
            onScroll={scrollShortcuts}
            onToggleCategory={toggleCategory}
            onToggleExperienceYears={filters.toggleExperienceYears}
            onToggleParam={filters.toggleParam}
            ordering={ordering}
            scrollerRef={shortcutScrollerRef}
            searchParams={searchParams}
            selectedCategories={selectedCategories}
            sidebarLoading={sidebarLoading}
            extraChip={hanoiChip}
          />
        )}

        {!showQuickExplore && hanoiChip && <div className="mt-2">{hanoiChip}</div>}

        {showMergeNotice && (
          <LocationMergeNotice
            expanded={noticeExpanded}
            mergedFrom={mergedFrom}
            onClose={() => setDismissedNotice(singleProvince.id)}
            onToggleExpanded={() => setNoticeExpanded((value) => !value)}
            provinceName={provName}
            selectedWardNames={selectedWardNames}
          />
        )}

        <div
          id="job-results"
          className={`mt-4 scroll-mt-40 grid grid-cols-1 gap-5 ${
            inlineQuickView ? 'lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)] lg:items-start' : 'lg:grid-cols-[300px_minmax(0,1fr)]'
          }`}
        >
          {!inlineQuickView && <div className="hidden lg:block">{filterSidebar}</div>}

          <JobResults
            count={count}
            didYouMean={didYouMean}
            onDidYouMean={(term) => handleDropdownSelect(term, searchBy)}
            emptyExtra={(
              <JobEmptyExtras
                isAuthenticated={isAuthenticated}
                onRequireLogin={promptLogin}
                onQuickView={setQuickViewJob}
                selectedCategories={selectedCategories}
                selectedLocations={selectedLocations}
              />
            )}
            footer={(
              <JobListFooter
                catChain={catChain}
                onCategorySelect={(id) => filters.setCommaParam('cat', [id])}
                relatedCategories={relatedCategories}
              />
            )}
            insertAfter={insertAfter}
            recommendationInsertAfter={inlineRecommendations.afterResultIndex}
            recommendedJobs={inlineRecommendations.results}
            isAuthenticated={isAuthenticated}
            loading={loading}
            onClearAll={hasFilters || searchParamKeyword ? filters.clearAllCriteria : undefined}
            onPageChange={filters.handlePageChange}
            onRequireLogin={promptLogin}
            onSearchByChange={(tabKey) => filters.updateParams({ search_by: tabKey === 'title' ? null : tabKey })}
            onSelectSuggestedWard={(wardId) => filters.setLocationParam([wardId])}
            onSetQuickViewJob={setQuickViewJob}
            onSortChange={(sort) => filters.updateParams({ sort })}
            ordering={ordering}
            page={page}
            quickViewJob={inlineQuickView ? quickViewJob : null}
            results={results}
            searchBy={searchBy}
            suggestedWards={suggestedWards}
            toolbarAction={(
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(true)}
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 transition hover:border-[var(--brand-primary)] lg:hidden"
              >
                <FilterIcon />
                Lọc nâng cao{activeFilterCount ? ` (${activeFilterCount})` : ''}
              </button>
            )}
            wardSuggestionInsertIndex={wardSuggestionInsertIndex}
          />

          {inlineQuickView && (
            <div
              style={{ '--sb-top': `${sidebarTop}px` }}
              className="transition-[top] duration-300 lg:sticky lg:top-[var(--sb-top)] lg:max-h-[calc(100dvh-var(--sb-top)-1rem)] lg:overflow-y-auto lg:[scrollbar-width:thin] rounded-xl"
            >
              <JobQuickView
                job={quickViewJob}
                onClose={() => setQuickViewJob(null)}
                isAuthenticated={isAuthenticated}
                onRequireLogin={promptLogin}
              />
            </div>
          )}
        </div>
      </div>

      <JobListOverlays
        filterDrawerOpen={filterDrawerOpen}
        filterSidebar={filterSidebar}
        isAuthenticated={isAuthenticated}
        isDesktop={isDesktop}
        quickViewJob={quickViewJob}
        onFilterDrawerClose={() => setFilterDrawerOpen(false)}
        onQuickViewClose={() => setQuickViewJob(null)}
        onRequireLogin={promptLogin}
      />
      <CreateJobAlertModal
        open={createAlertOpen}
        initialValues={jobAlertInitialValues}
        onClose={() => setCreateAlertOpen(false)}
      />
    </div>
  )
}
