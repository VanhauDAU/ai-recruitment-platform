import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BookOpenIcon, CircleCheckIcon, ClockIcon, FolderOpenIcon, TriangleAlertIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminKnowledgeKeys,
  getAdminKnowledgeArticles,
  getAdminKnowledgeArticleSummary,
  getAdminKnowledgeCategories,
  KNOWLEDGE_ARTICLE_TYPES,
} from '@/entities/content/knowledgebase'
import { KnowledgeCategoryManager } from '@/features/admin/content/manage-knowledge-categories'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatNumber } from '@/shared/lib/format'
import { Button, EmptyState, Pagination, QueryState, SearchInput, Select } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { FilterChips, Panel, StatTiles, Toolbar } from '@/shared/ui/layout'
import {
  activeKnowledgeView,
  KNOWLEDGE_FILTER_KEYS,
  knowledgeSummaryParams,
  knowledgeViewPatch,
} from '../model/knowledge-list'
import { knowledgeColumns, knowledgeExportColumns } from './knowledge-list-columns'

const PAGE_SIZE = 20
const TILES = [
  { value: 'all', label: m.admin_knowledge_list_tile_all, metric: 'total', icon: <BookOpenIcon aria-hidden /> },
  { value: 'published', label: m.admin_knowledge_list_tile_published, metric: 'published', icon: <CircleCheckIcon aria-hidden /> },
  { value: 'drafts', label: m.admin_knowledge_list_tile_drafts, metric: 'drafts', icon: <ClockIcon aria-hidden /> },
  { value: 'overdue', label: m.admin_knowledge_list_tile_overdue, metric: 'overdue', icon: <TriangleAlertIcon aria-hidden /> },
]
// Chip lọc nhanh: mỗi chip đặt một query param.
const CHIPS = [
  { value: 'due_soon', label: m.admin_knowledge_list_chip_due_soon, key: 'review_due', filter: 'due_soon' },
  { value: 'archived', label: m.admin_knowledge_list_chip_archived, key: 'lifecycle', filter: 'ARCHIVED' },
]

/** Danh sách FAQ/hướng dẫn: ô tổng quan, lọc, tìm kiếm, sắp xếp theo cột và quản lý chuyên mục. */
export default function AdminKnowledgeBaseManagement() {
  const list = useListParams({ keys: KNOWLEDGE_FILTER_KEYS })
  const { filters } = list
  const [categoryOpen, setCategoryOpen] = useState(false)
  const summaryParams = knowledgeSummaryParams(list.params)
  const categoriesQuery = useQuery({ queryKey: adminKnowledgeKeys.categories, queryFn: getAdminKnowledgeCategories })
  const articlesQuery = useQuery({
    queryKey: adminKnowledgeKeys.articles(list.params),
    queryFn: ({ signal }) => getAdminKnowledgeArticles(list.params, { signal }),
    // Giữ dòng trên màn khi trang, bộ lọc hoặc thứ tự kế tiếp đang tải.
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({
    queryKey: adminKnowledgeKeys.summary(summaryParams),
    queryFn: ({ signal }) => getAdminKnowledgeArticleSummary(summaryParams, { signal }),
  })
  const rows = articlesQuery.data?.results || []
  const columns = knowledgeColumns()
  const chipValue = CHIPS.find((chip) => filters[chip.key] === chip.filter)?.value || ''
  const chooseChip = (value) => list.set(Object.fromEntries(
    CHIPS.map((chip) => [chip.key, chip.value === value ? chip.filter : '']),
  ))
  const table = (data) => (
    <DataTable
      columns={columns}
      rows={data}
      loading={articlesQuery.isPending}
      ordering={filters.ordering}
      onOrderingChange={list.setOrdering}
      caption={m.admin_nav_knowledgebase()}
      rowProps={(article) => ({ 'data-testid': `admin-knowledge-row-${article.public_id}` })}
      className={articlesQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )

  return (
    <>
      <StatTiles
        ariaLabel={m.admin_knowledge_list_tiles_aria()}
        value={activeKnowledgeView(filters)}
        onChange={(view) => list.set(knowledgeViewPatch(view))}
        items={TILES.map((tile) => ({
          key: tile.value,
          value: tile.value,
          label: tile.label(),
          icon: tile.icon,
          count: summaryQuery.data ? formatNumber(summaryQuery.data[tile.metric] || 0) : undefined,
        }))}
      />
      <Panel flush>
        <Toolbar
          start={(
            <SearchInput
              aria-label={m.admin_knowledge_list_search_aria()}
              placeholder={m.admin_knowledge_list_search_placeholder()}
              value={list.search}
              onChange={list.setSearch}
            />
          )}
          end={(
            <>
              {list.hasFilters && <Button variant="ghost" onClick={list.clear}>{m.admin_knowledge_list_clear_filters()}</Button>}
              <DataActions
                rows={rows}
                columns={knowledgeExportColumns()}
                filename={`noi-dung-tro-giup-trang-${list.page}`}
                exportLabel={m.admin_knowledge_list_export_scope({ count: rows.length, page: list.page })}
                onRefresh={() => Promise.all([articlesQuery.refetch(), categoriesQuery.refetch(), summaryQuery.refetch()])}
                refreshing={articlesQuery.isFetching || categoriesQuery.isFetching || summaryQuery.isFetching}
              />
              <Button
                icon={<FolderOpenIcon aria-hidden />}
                title={m.admin_knowledge_list_manage_categories()}
                data-print-hide="true"
                onClick={() => setCategoryOpen(true)}
              >
                {m.admin_knowledge_list_categories()}
              </Button>
            </>
          )}
        >
          <Select
            className="w-full sm:w-48"
            aria-label={m.admin_knowledge_list_category_aria()}
            value={filters.category}
            onChange={(category) => list.set({ category })}
            options={[
              { value: '', label: m.admin_knowledge_list_category_all() },
              ...(categoriesQuery.data || []).map((item) => ({ value: item.slug, label: item.name })),
            ]}
          />
          <Select
            className="w-full sm:w-44"
            aria-label={m.admin_knowledge_list_type_aria()}
            value={filters.type}
            onChange={(type) => list.set({ type })}
            options={[{ value: '', label: m.admin_knowledge_list_type_all() }, ...KNOWLEDGE_ARTICLE_TYPES]}
          />
        </Toolbar>
        <div className="border-b border-line px-3 py-2.5">
          <FilterChips
            label={m.admin_knowledge_list_quick_label()}
            ariaLabel={m.admin_knowledge_list_quick_aria()}
            value={chipValue}
            onChange={chooseChip}
            items={CHIPS.map((chip) => ({ value: chip.value, label: chip.label() }))}
          />
        </div>
        <div className="[&>[role=alert]]:m-3">
          <QueryState
            query={articlesQuery}
            skeleton={table([])}
            errorTitle={m.admin_knowledge_list_load_error()}
            empty={<EmptyState compact title={m.admin_knowledge_list_empty()} />}
          >
            {(page) => table(page.results)}
          </QueryState>
        </div>
        {articlesQuery.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={articlesQuery.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
      <KnowledgeCategoryManager open={categoryOpen} onClose={() => setCategoryOpen(false)} />
    </>
  )
}
