import { FilterIcon, SearchIcon, SendIcon } from 'lucide-react'
import { lazy, Suspense, useId, useState } from 'react'
import { EmployerJobSelect } from '@/entities/job/job'
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filtersToParams,
  PAGE_SIZES,
  useCandidateSearch,
  useInviteCandidates,
} from '@/features/employer/candidate/search-candidates'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { useMediaQuery } from '@/shared/hooks/use-media-query'
import useConfirmAction from '@/shared/ui/confirm-action/use-confirm-action'
import { Alert, Button, Checkbox, EmptyState, Pagination, SearchInput, Sheet, SkeletonText } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Page, PageHeader, Panel, Toolbar } from '@/shared/ui/layout'
import { CANDIDATE_EXPORT_COLUMNS } from '../lib/candidate-text'
import CandidateCard from './CandidateCard'
import CandidateFilters from './CandidateFilters'
import './candidate-search.css'

const CandidateQuickView = lazy(() => import('@/features/employer/candidate/search-candidates').then((module) => ({ default: module.CandidateQuickView })))
const ACTIVE_JOBS = { status: 'active' }

const canInvite = (candidate) => !candidate.applied && !candidate.invited

/**
 * Tìm CV: chọn một tin đang tuyển, hệ thống xếp các ứng viên đang bật "cho phép NTD tìm
 * kiếm" theo mức phù hợp với tin. Từ khóa lọc ngay khi gõ; các trường khác ở cột lọc (Sheet
 * trên màn hẹp) áp dụng khi bấm "Tìm CV". Kết quả ẩn danh; NTD mời kết nối một hoặc nhiều người.
 */
export default function CandidateSearchWorkspace() {
  const list = useListParams({ keys: ['job', 'q'] })
  const jobPublicId = list.filters.job
  const wide = useMediaQuery('(min-width: 1280px)')
  const formId = useId()
  const [draft, setDraft] = useState(EMPTY_FILTERS)
  const [applied, setApplied] = useState(EMPTY_FILTERS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[1])
  const [opened, setOpened] = useState(null)
  const params = { job: jobPublicId, page: list.page, page_size: pageSize, ...filtersToParams({ ...applied, q: list.filters.q }) }
  const signature = JSON.stringify(params)
  const [selection, setSelection] = useState({ signature: '', refs: [] })
  const selected = selection.signature === signature ? selection.refs : []
  const select = (refs) => setSelection({ signature, refs })
  const { confirmationModal, requestConfirmation } = useConfirmAction()

  const searchQuery = useCandidateSearch(params)
  const inviteMutation = useInviteCandidates(jobPublicId, { onSettled: () => select([]) })
  const data = searchQuery.data || { count: 0, results: [] }
  const invitable = data.results.filter(canInvite).map((candidate) => candidate.ref)
  const allSelected = invitable.length > 0 && invitable.every((ref) => selected.includes(ref))
  const filterCount = activeFilterCount(applied)
  const hasFilters = filterCount > 0 || Boolean(list.filters.q)

  function applyFilters(event) {
    event.preventDefault()
    setApplied(draft)
    setFiltersOpen(false)
    list.setPage(1)
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS)
    setApplied(EMPTY_FILTERS)
    if (list.search) list.setSearch('')
    list.setPage(1)
  }

  function confirmInvite() {
    requestConfirmation({
      title: m.employer_workspace_search_bulk_title({ count: selected.length }),
      description: m.employer_workspace_search_bulk_description(),
      confirmText: m.employer_workspace_search_invite(),
      onConfirm: () => inviteMutation.mutateAsync(selected),
    })
  }

  const filterActions = (
    <>
      <Button onClick={clearFilters}>{m.employer_workspace_search_clear_filters()}</Button>
      <Button type="submit" form={formId} variant="primary" icon={<SearchIcon aria-hidden />}>{m.employer_workspace_search_submit()}</Button>
    </>
  )
  const filterForm = (
    <form id={formId} noValidate aria-label={m.employer_workspace_search_filters_title()} onSubmit={applyFilters}>
      <CandidateFilters value={draft} onChange={setDraft} />
    </form>
  )

  let results
  if (!jobPublicId) {
    results = <EmptyState scene="searchJob" title={m.employer_workspace_search_pick_job()} />
  } else if (searchQuery.isError && !searchQuery.data) {
    results = (
      <Alert
        className="m-3"
        tone={searchQuery.error?.response?.status === 409 ? 'info' : 'danger'}
        title={getApiErrorMessage(searchQuery.error, m.employer_workspace_search_load_failed())}
        action={<Button size="sm" onClick={() => searchQuery.refetch()}>{m.employer_workspace_search_retry()}</Button>}
      />
    )
  } else if (searchQuery.isPending) {
    results = (
      <div className="flex flex-col gap-6 p-4" aria-label={m.employer_workspace_search_loading_aria()}>
        <SkeletonText lines={4} avatar />
        <SkeletonText lines={4} avatar />
      </div>
    )
  } else if (data.results.length === 0) {
    results = (
      <EmptyState
        title={hasFilters ? m.employer_workspace_search_no_match() : m.employer_workspace_search_empty()}
        action={hasFilters && <Button onClick={clearFilters}>{m.employer_workspace_search_clear_filters()}</Button>}
      />
    )
  } else {
    results = (
      <ul className="cs-list" data-stale={searchQuery.isPlaceholderData || undefined}>
        {data.results.map((candidate) => (
          <CandidateCard
            key={candidate.ref}
            candidate={candidate}
            selected={selected.includes(candidate.ref)}
            selectable={canInvite(candidate)}
            onSelect={(ref, checked) => select(checked ? [...selected, ref] : selected.filter((item) => item !== ref))}
            onOpen={setOpened}
          />
        ))}
      </ul>
    )
  }

  return (
    <Page width="wide">
      <PageHeader
        title={m.employer_workspace_title_candidate_search()}
        description={m.employer_workspace_search_page_intro()}
        help={[m.employer_page_help_candidate_search_1(), m.employer_page_help_candidate_search_2()]}
      />
      <div className="grid items-start gap-4 xl:grid-cols-[296px_minmax(0,1fr)]">
        {wide && (
          <Panel
            as="aside"
            title={m.employer_workspace_search_filters_title()}
            className="sticky top-3 flex max-h-[calc(var(--workspace-viewport,100dvh)-24px)] flex-col"
            bodyClassName="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            footer={<div className="grid grid-cols-2 gap-2 [&>*]:w-full">{filterActions}</div>}
          >
            {filterForm}
          </Panel>
        )}
        <Panel flush>
          <Toolbar
            start={(
              <SearchInput
                value={list.search}
                onChange={list.setSearch}
                aria-label={m.employer_workspace_search_keyword_label()}
                placeholder={m.employer_workspace_search_keyword_placeholder()}
              />
            )}
            end={(
              <DataActions
                rows={data.results}
                columns={CANDIDATE_EXPORT_COLUMNS}
                filename={`tim-cv-trang-${list.page}`}
                exportLabel={m.employer_workspace_export_scope({ count: data.results.length, page: list.page })}
                onRefresh={jobPublicId ? () => searchQuery.refetch() : undefined}
                refreshing={searchQuery.isFetching}
              />
            )}
          >
            <div className="w-full sm:w-64">
              <EmployerJobSelect
                aria-label={m.employer_workspace_search_job_aria()}
                placeholder={m.employer_workspace_search_job_placeholder()}
                params={ACTIVE_JOBS}
                value={jobPublicId}
                onChange={(value) => list.set({ job: value })}
              />
            </div>
            {!wide && (
              <Button icon={<FilterIcon aria-hidden />} onClick={() => setFiltersOpen(true)}>
                {filterCount
                  ? m.employer_workspace_search_filters_count({ count: filterCount })
                  : m.employer_workspace_search_filters_title()}
              </Button>
            )}
          </Toolbar>
          {jobPublicId && data.count > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-canvas px-4 py-2 text-[13px]">
              <Checkbox
                checked={allSelected}
                disabled={invitable.length === 0}
                onChange={(checked) => select(checked ? invitable : [])}
              >
                {m.employer_workspace_search_select_all()}
              </Checkbox>
              <span className="font-semibold tabular-nums">{m.employer_workspace_search_matches({ count: data.count })}</span>
              <span className="text-fg-subtle tabular-nums">{m.employer_workspace_search_selected({ count: selected.length })}</span>
              <Button
                size="sm"
                className="ml-auto"
                icon={<SendIcon aria-hidden />}
                disabled={selected.length === 0}
                loading={inviteMutation.isPending}
                onClick={confirmInvite}
              >
                {m.employer_workspace_search_invite()}
              </Button>
            </div>
          )}
          <div role="region" aria-label={m.employer_workspace_search_results_title()}>{results}</div>
          {jobPublicId && data.count > 0 && (
            <div className="border-t border-line px-4 py-3">
              <Pagination
                page={list.page}
                pageSize={pageSize}
                total={data.count}
                onChange={list.setPage}
                pageSizeOptions={PAGE_SIZES}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  list.setPage(1)
                }}
              />
            </div>
          )}
        </Panel>
      </div>

      {!wide && (
        <Sheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={m.employer_workspace_search_filters_title()}
          footer={filterActions}
        >
          {filterForm}
        </Sheet>
      )}
      {opened && (
        <Suspense fallback={null}>
          <CandidateQuickView candidate={opened} jobPublicId={jobPublicId} onClose={() => setOpened(null)} />
        </Suspense>
      )}
      {confirmationModal}
    </Page>
  )
}
