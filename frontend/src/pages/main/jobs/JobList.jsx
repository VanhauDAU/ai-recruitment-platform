import { useMemo, useRef, useState } from 'react'
import { FilterIcon } from 'lucide-react'
import { useLoginPrompt } from '@/features/common/account/auth'
import { CreateJobAlertModal } from '@/features/main/job/manage-job-alerts'
import { useSession } from '@/entities/account/session'
import { useHideOnScroll } from '@/shared/hooks/use-hide-on-scroll'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import { formatNumber } from '@/entities/job/job'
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
import useJobListHeading from './model/use-job-list-heading'
import useShortcutScroller from './model/use-shortcut-scroller'
import useCategoryFilter from './model/use-category-filter'
import useJobListSaving from './model/use-job-list-saving'
import { relatedCategoryChips, relatedSearchTerms } from './lib/related-terms'
import { resultInsertPositions } from './lib/result-inserts'
import './ui/job-list.css'

export default function JobList() {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false)
  const [quickViewJob, setQuickViewJob] = useState(null)
  const searchBoxRef = useRef(null)
  const { isAuthenticated, user } = useSession()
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

  const categoryFilter = useCategoryFilter({ categories, selectedCategories, setCommaParam: filters.setCommaParam })
  const { groups } = categoryFilter

  // "Khám phá nhanh" là lối vào duyệt việc, không phải một phần của kết quả:
  // ẩn khi user đã gõ từ khoá (đã biết rõ muốn gì), còn lọc theo địa điểm/ngành
  // vẫn là duyệt nên giữ lại. Không có ngành nghề nào thì cũng không có gì để gợi ý.
  const showQuickExplore = !searchParamKeyword && (sidebarLoading || groups.length > 0)
  const shortcuts = useShortcutScroller(`${showQuickExplore}|${sidebarLoading}|${groups.length}`)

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

  const saving = useJobListSaving({ filters, provinces, selectedLocationGroups })
  const heading = useJobListHeading({ categories, count, loading, searchParams, selectedCategories, selectedLocationGroups })

  // Khối chèn giữa danh sách: banner, "Ứng viên cũng tìm kiếm" và gợi ý phường/xã (xem lib/result-inserts).
  const relatedTerms = useMemo(
    () => relatedSearchTerms(categories, selectedCategories),
    [categories, selectedCategories],
  )
  const relatedCategories = useMemo(
    () => relatedCategoryChips(categories, selectedCategories),
    [categories, selectedCategories],
  )
  const inserts = resultInsertPositions({ resultCount: results.length, locationKey: selectedLocationKey, hasRelatedTerms: relatedTerms.length > 0 })
  const insertAfter = {}
  if (inserts.bannerIndex) insertAfter[inserts.bannerIndex] = <PlacementBanner placement="job_list_inline" />
  if (inserts.termsIndex) insertAfter[inserts.termsIndex] = <RelatedSearchesCard terms={relatedTerms} onSelect={handleDropdownSelect} />

  const inlineQuickView = quickViewJob && isDesktop
  const activeFilterCount = hasFilters
    ? [...searchParams.keys()].filter((key) => !['search', 'search_by', 'page', 'ordering'].includes(key)).length
    : 0

  // Dùng lại cho cả cột dính (desktop) và drawer lọc (mobile).
  const filterSidebar = (
    <JobFilterSidebar
      categoryCheckState={categoryFilter.checkState}
      childrenOf={categoryFilter.childrenOf}
      demandCounts={demandCounts}
      expandedGroups={categoryFilter.expandedGroups}
      expYears={expYears}
      groups={groups}
      hasFilters={hasFilters}
      industries={industries}
      onApplyCustomSalary={filters.applyCustomSalary}
      onClearFilters={filters.clearFilters}
      onSaveFilter={saving.saveFilter}
      onSalaryChange={filters.onSalaryChange}
      onSetCommaParam={filters.setCommaParam}
      onSetExpandedGroups={categoryFilter.setExpandedGroups}
      onSetSalaryFrom={filters.setSalaryFrom}
      onSetSalaryTo={filters.setSalaryTo}
      onSetShowAllGroups={categoryFilter.setShowAllGroups}
      onToggleCategory={categoryFilter.toggle}
      onToggleExperienceYears={filters.toggleExperienceYears}
      onUpdateParams={filters.updateParams}
      salaryFrom={filters.salaryFrom}
      salaryKey={filters.salaryKey}
      salaryTo={filters.salaryTo}
      searchParams={searchParams}
      showAllGroups={categoryFilter.showAllGroups}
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
        selectedLocationLabel={heading.locationSummary || (selectedLocations.length ? 'Đang tải địa điểm...' : '')}
        selectedLocations={selectedLocations}
      />

      <div className="max-w-6xl mx-auto px-4 py-4">
        <JobListHeader
          catChain={heading.catChain}
          activeSearchKeyword={heading.searchLabel}
          contextLabel={heading.contextLabel}
          count={count}
          canCreateJobAlert={saving.canCreateJobAlert}
          fullContextLabel={heading.fullContextLabel}
          fullLocationSummary={heading.fullLocationSummary}
          hasSelectedLocation={selectedLocations.length > 0}
          isLocationContext={heading.isLocationContext}
          loading={loading}
          locationSummary={heading.locationSummary}
          onCategorySelect={(id) => filters.setCommaParam('cat', [id])}
          onJumpToResults={jumpToResults}
          onCreateJobAlert={saving.createJobAlert}
          onLocationPickerOpen={openLocationPicker}
          onSuggestedLocationSelect={filters.selectSuggestedLocation}
          searchSuggestion={keyword.trim()}
          updateLabel={heading.updateLabel}
        />

        {showQuickExplore && (
          <QuickExplore
            canScrollLeft={shortcuts.canScrollLeft}
            canScrollRight={shortcuts.canScrollRight}
            expYears={expYears}
            groups={groups}
            onOpenAllCategories={categoryFilter.openAll}
            onScroll={shortcuts.scroll}
            onToggleCategory={categoryFilter.toggle}
            onToggleExperienceYears={filters.toggleExperienceYears}
            onToggleParam={filters.toggleParam}
            ordering={ordering}
            scrollerRef={shortcuts.scrollerRef}
            searchParams={searchParams}
            selectedCategories={selectedCategories}
            sidebarLoading={sidebarLoading}
            extraChip={hanoiChip}
          />
        )}

        {!showQuickExplore && hanoiChip && <div className="mt-2">{hanoiChip}</div>}

        <LocationMergeNotice selectedLocationGroups={selectedLocationGroups} />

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
                catChain={heading.catChain}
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
            wardSuggestionInsertIndex={inserts.wardIndex}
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
      <CreateJobAlertModal {...saving.alertModal} />
    </div>
  )
}
