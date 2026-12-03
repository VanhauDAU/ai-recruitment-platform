import { SEARCH_BY_TABS } from '@/features/main/job/search-jobs'
import { m } from '@/shared/config/i18n'
import { MascotEmpty } from '@/shared/ui/mascot'
import { JOB_SORT_OPTIONS } from '../lib/job-sort-options'
import { PAGE_SIZE } from '../lib/job-list-params'
import JobCard from './JobCard'
import JobCardSkeleton from './JobCardSkeleton'
import WardSuggestionCard from './WardSuggestionCard'
import { Button, Pagination, Select } from '@/shared/ui/core'

export default function JobResults({
  count,
  didYouMean,
  emptyExtra,
  footer,
  insertAfter = {},
  isAuthenticated,
  loading,
  onClearAll,
  onDidYouMean,
  onPageChange,
  onRequireLogin,
  onSearchByChange,
  onSelectSuggestedWard,
  onSetQuickViewJob,
  onSortChange,
  ordering,
  page,
  quickViewJob,
  recommendationInsertAfter,
  recommendedJobs = [],
  results,
  searchBy,
  suggestedWards,
  toolbarAction,
  wardSuggestionInsertIndex,
}) {
  const recommendedInsertIndex = Math.min(
    Math.max(Number(recommendationInsertAfter) || 0, 0),
    Math.max(results.length - 1, 0),
  )

  return (
    <div className="min-w-0 lg:col-span-1">
      <div className={quickViewJob ? 'hidden' : 'job-results-toolbar mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between'}>
        <div className="job-list-scroll-row flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-500">Tìm kiếm theo:</span>
          {SEARCH_BY_TABS.map((tab) => {
            const active = searchBy === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSearchByChange(tab.key)}
                className={`job-list-chip cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)]'
                }`}
              >
                {active && '✓ '}
                {tab.label}
              </button>
            )
          })}
        </div>
        <div className="job-results-toolbar__sort flex items-center gap-2">
          {toolbarAction}
          <span className="flex items-center gap-2">
            <span className="job-results-toolbar__sort-label shrink-0 text-sm text-gray-500">Sắp xếp theo:</span>
            <Select
              value={ordering}
              onChange={onSortChange}
              className="job-results-toolbar__select w-40"
              options={JOB_SORT_OPTIONS}
            />
          </span>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <JobCardSkeleton key={index} />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div>
          <div className="rounded-xl border border-gray-200 bg-white px-6 py-16">
            <MascotEmpty
              scene="emptyStateJobs"
              description={
                <span className="text-gray-500">
                  Rất tiếc, chưa tìm thấy công việc phù hợp với tiêu chí của bạn.
                  <br />
                  Hãy thử thay đổi từ khóa hoặc bộ lọc để mở rộng kết quả tìm kiếm.
                  {didYouMean && (
                    <span className="mt-3 block text-gray-600">
                      {m.candidate_search_did_you_mean()}{' '}
                      <button type="button" onClick={() => onDidYouMean?.(didYouMean)} className="cursor-pointer font-semibold text-[var(--brand-primary)] underline-offset-2 hover:underline">
                        {didYouMean}
                      </button>
                      ?
                    </span>
                  )}
                </span>
              }
            >
              {onClearAll && (
                <Button variant="primary" shape="round" onClick={onClearAll}>
                  Xóa bộ lọc & từ khóa
                </Button>
              )}
            </MascotEmpty>
          </div>
          {emptyExtra}
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((job, index) => (
            <div key={job.public_id} className="space-y-3">
              <JobCard
                job={job}
                isAuthenticated={isAuthenticated}
                onRequireLogin={onRequireLogin}
                onQuickView={onSetQuickViewJob}
                compact={Boolean(quickViewJob)}
                active={quickViewJob?.public_id === job.public_id}
              />
              {!quickViewJob && suggestedWards.length > 0 && index + 1 === wardSuggestionInsertIndex && (
                <WardSuggestionCard wards={suggestedWards} onSelect={onSelectSuggestedWard} />
              )}
              {!quickViewJob && insertAfter[index + 1]}
              {!quickViewJob && recommendedJobs.length > 0 && index === recommendedInsertIndex && (
                <div className="space-y-3" aria-label="Việc làm đề xuất cho bạn">
                  {recommendedJobs.map((recommendedJob) => (
                    <JobCard
                      key={`recommended-${recommendedJob.public_id}`}
                      job={recommendedJob}
                      isAuthenticated={isAuthenticated}
                      onRequireLogin={onRequireLogin}
                      onQuickView={onSetQuickViewJob}
                      recommendationLabel="Đề xuất cho bạn"
                      comparisonEnabled={false}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {count > PAGE_SIZE && (
        <div className="mt-6 flex justify-center">
          <Pagination showRange={false}
            page={page}
            pageSize={PAGE_SIZE}
            total={count}
            simple={Boolean(quickViewJob)}
            onChange={onPageChange}
          />
        </div>
      )}

      {!loading && !quickViewJob && footer}
    </div>
  )
}
