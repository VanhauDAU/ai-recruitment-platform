import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BotIcon, ChevronRightIcon, DownloadIcon, EllipsisVerticalIcon, NetworkIcon, UploadIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { adminCvKeys, adminCvPositions, adminCvSamples, exportAdminCvPositions, getAdminCvCoverage, importAdminCvPositions } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { triggerBlobDownload } from '@/shared/lib/download-blob'
import { sortRows } from '@/shared/lib/sort-rows'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, Combobox, EmptyState, IconButton, LinkButton, Menu, Pagination, Progress, SearchInput, StatusDot, Tabs, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { TOTAL_VARIANTS, coverageSummary } from '../model/catalog'
import GenerateSamplesModal from './GenerateSamplesModal'
import ReviewQueue from './ReviewQueue'

const PAGE_SIZE = 20

// Nội dung gợi ý của một vị trí bằng chữ: bao nhiêu bản riêng, còn lại dùng bản chung.
function ContentStatus({ summary }) {
  const { own, pending } = summary
  return (
    <div className="grid min-w-44 gap-1">
      <div className="flex items-center gap-2 text-xs">
        <Progress value={(own * 100) / TOTAL_VARIANTS} label={m.admin_cv_coverage_label()} className="w-16" />
        <span className="whitespace-nowrap">{own === 0 ? m.admin_cv_coverage_generic() : m.admin_cv_coverage_own({ own, total: TOTAL_VARIANTS })}</span>
      </div>
      {pending > 0 && <Badge tone="warning" className="justify-self-start">{m.admin_cv_coverage_pending({ count: pending })}</Badge>}
    </div>
  )
}

const COLUMNS = [
  {
    key: 'position_name',
    title: m.admin_cv_col_position(),
    sortField: 'position_name',
    card: 'title',
    render: (row) => (
      <div className="min-w-0">
        <TextLink to={adminPath(`/cv/vi-tri/${row.public_id}`)} className="font-medium">{row.position_name}</TextLink>
        <div className="text-xs text-fg-muted">{row.industry_name}</div>
      </div>
    ),
  },
  {
    key: 'section_preset', hideBelow: 'md',
    title: m.admin_cv_col_sections(),
    sortField: 'section_count',
    render: (row) => (row.section_preset?.length ? m.admin_cv_sections_chosen({ count: row.section_preset.length }) : <span className="text-fg-subtle">{m.admin_cv_default()}</span>),
  },
  {
    key: 'field_count', hideBelow: 'md',
    title: m.admin_cv_col_fields(),
    sortField: 'field_count',
    render: (row) => (row.field_count ? m.admin_cv_fields_count({ count: row.field_count }) : <span className="text-fg-subtle">{m.admin_cv_none_yet()}</span>),
  },
  { key: 'coverage', title: m.admin_cv_col_content(), sortField: 'coverage', render: (row) => <ContentStatus summary={row.summary} /> },
  {
    key: 'is_active',
    title: m.admin_cv_col_active(),
    sortField: 'is_active',
    render: (row) => <StatusDot tone={row.is_active ? 'success' : 'neutral'}>{row.is_active ? m.admin_cv_yes() : m.admin_cv_hidden()}</StatusDot>,
  },
  {
    key: 'actions',
    title: '',
    align: 'right',
    card: 'plain',
    render: (row) => (
      <LinkButton size="sm" to={adminPath(`/cv/vi-tri/${row.public_id}`)} iconRight={<ChevronRightIcon aria-hidden />}>{m.admin_cv_setup()}</LinkButton>
    ),
  },
]
const EXPORT_COLUMNS = [
  { key: 'position_name', label: m.admin_cv_col_position() },
  { key: 'industry_name', label: m.admin_cv_col_industry() },
  { label: m.admin_cv_col_sections(), value: (row) => (row.section_preset?.length ? m.admin_cv_sections_chosen({ count: row.section_preset.length }) : m.admin_cv_default()) },
  { key: 'field_count', label: m.admin_cv_col_fields() },
  { label: m.admin_cv_col_content(), value: (row) => (row.summary.own ? m.admin_cv_coverage_own({ own: row.summary.own, total: TOTAL_VARIANTS }) : m.admin_cv_coverage_generic()) },
  { label: m.admin_cv_col_active(), value: (row) => (row.is_active ? m.admin_cv_yes() : m.admin_cv_hidden()) },
]
const SORT_VALUES = { section_count: (row) => row.section_preset?.length || 0, coverage: (row) => row.summary.own }
const byIndustryThenName = (left, right) => `${left.industry_name}${left.position_name}`.localeCompare(`${right.industry_name}${right.position_name}`, 'vi')

function PositionList({ onGenerate }) {
  const queryClient = useQueryClient()
  const list = useListParams({ keys: ['q', 'industry', 'ordering'] })
  const fileInput = useRef(null)
  const positions = useQuery({ queryKey: adminCvKeys.positions, queryFn: () => adminCvPositions.list() })
  const coverage = useQuery({ queryKey: adminCvKeys.coverage, queryFn: getAdminCvCoverage })
  const importJson = useMutation({
    mutationFn: async (file) => importAdminCvPositions(JSON.parse(await file.text())),
    onSuccess: (result) => {
      [adminCvKeys.positions, adminCvKeys.coverage, adminCvKeys.samples].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
      toast.success(m.admin_cv_import_done({ positions: result.positions, samples: result.samples }))
    },
    onError: (error) => toast.error(error instanceof SyntaxError ? m.admin_cv_import_invalid() : getApiErrorMessage(error, m.admin_cv_import_failed())),
  })
  const exportJson = () => exportAdminCvPositions()
    .then((data) => triggerBlobDownload(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'cv-positions.json'))
    .catch((error) => toast.error(getApiErrorMessage(error, m.admin_cv_action_failed())))

  const coverageById = Object.fromEntries((coverage.data?.results || []).map((row) => [row.position_public_id, row.coverage]))
  const term = list.search.trim().toLocaleLowerCase('vi')
  const all = (positions.data || []).map((row) => ({ ...row, summary: coverageSummary(coverageById[row.position_public_id]) }))
  const filtered = all
    .filter((row) => (!term || row.position_name.toLocaleLowerCase('vi').includes(term)) && (!list.filters.industry || row.industry_name === list.filters.industry))
    .sort(byIndustryThenName)
  const rows = sortRows(filtered, list.filters.ordering, SORT_VALUES)
  const pageRows = rows.slice((list.page - 1) * PAGE_SIZE, list.page * PAGE_SIZE)
  const industries = [...new Set(all.map((row) => row.industry_name).filter(Boolean))].sort((left, right) => left.localeCompare(right, 'vi'))

  return (
    <Panel flush>
      <Toolbar
        start={<SearchInput value={list.search} onChange={list.setSearch} aria-label={m.admin_cv_search_positions()} placeholder={m.admin_cv_search_positions()} />}
        end={(
          <>
            <DataActions
              rows={pageRows}
              columns={EXPORT_COLUMNS}
              filename={`vi-tri-cv-trang-${list.page}`}
              exportLabel={m.admin_cv_positions_export({ count: pageRows.length, page: list.page })}
              onRefresh={() => Promise.all([positions.refetch(), coverage.refetch()])}
              refreshing={positions.isFetching || coverage.isFetching}
            />
            <Button variant="primary" icon={<BotIcon aria-hidden />} onClick={onGenerate}>{m.admin_cv_generate()}</Button>
            <Menu
              trigger={<IconButton variant="secondary" label={m.ui_more_actions()}><EllipsisVerticalIcon aria-hidden /></IconButton>}
              items={[
                { key: 'export', icon: <DownloadIcon aria-hidden />, label: m.admin_cv_export_json(), onSelect: exportJson },
                { key: 'import', icon: <UploadIcon aria-hidden />, label: m.admin_cv_import_json(), onSelect: () => fileInput.current?.click() },
              ]}
            />
            <input
              ref={fileInput}
              type="file"
              accept="application/json"
              hidden
              onChange={(event) => {
                if (event.target.files[0]) importJson.mutate(event.target.files[0])
                event.target.value = ''
              }}
            />
          </>
        )}
      >
        <Combobox
          aria-label={m.admin_cv_filter_industry()}
          placeholder={m.admin_cv_any_industry()}
          value={list.filters.industry || null}
          onChange={(industry) => list.set({ industry })}
          options={industries.map((name) => ({ value: name, label: name }))}
          className="w-full sm:w-52"
        />
      </Toolbar>
      <DataTable
        columns={COLUMNS}
        rows={pageRows}
        loading={positions.isPending}
        rowKey="position_public_id"
        ordering={list.filters.ordering}
        onOrderingChange={list.setOrdering}
        empty={<EmptyState compact icon={<NetworkIcon />} title={positions.isError ? m.ui_load_failed() : m.ui_no_results()} />}
        caption={m.admin_cv_tab_positions()}
      />
      {rows.length > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={rows.length} onChange={list.setPage} />
        </div>
      )}
    </Panel>
  )
}

/** Nội dung CV dựng sẵn theo vị trí: danh sách vị trí và hàng chờ duyệt bản AI viết (`?tab=review`). */
export default function AdminCvPositions() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [generating, setGenerating] = useState(false)
  const positions = useQuery({ queryKey: adminCvKeys.positions, queryFn: () => adminCvPositions.list(), enabled: generating })
  const review = useQuery({ queryKey: adminCvKeys.samplesInReview(), queryFn: () => adminCvSamples.list({ status: 'in_review' }) })
  const refresh = () => [adminCvKeys.positions, adminCvKeys.coverage, adminCvKeys.samples].forEach((queryKey) => queryClient.invalidateQueries({ queryKey }))
  const tab = params.get('tab') === 'review' ? 'review' : 'positions'

  return (
    <>
      <Tabs
        variant="pill"
        ariaLabel={m.admin_cv_tab_positions()}
        value={tab}
        onChange={(next) => setParams(next === 'review' ? { tab: next } : {}, { replace: true })}
        items={[
          { value: 'positions', label: m.admin_cv_positions_list(), content: <PositionList onGenerate={() => setGenerating(true)} /> },
          { value: 'review', label: m.admin_cv_todo_review(), count: review.data?.length || undefined, content: <ReviewQueue /> },
        ]}
        panelClassName="pt-3"
      />
      {generating && <GenerateSamplesModal open positions={positions.data || []} onClose={() => setGenerating(false)} onFinished={refresh} />}
    </>
  )
}
