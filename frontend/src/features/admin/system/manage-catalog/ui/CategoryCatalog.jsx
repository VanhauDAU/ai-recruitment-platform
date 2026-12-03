import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDownIcon, ChevronRightIcon, FolderTreeIcon, GitBranchIcon, PencilIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { adminCatalogKeys, getAdminJobCategories, updateAdminJobCategory } from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, IconButton, Input, QueryState, Select, Switch } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { STATUS_OPTIONS, notifyWithUndo } from '../model/catalog'
import {
  CATEGORY_TYPES,
  branchKeys,
  buildCategoryTree,
  categoryMatcher,
  filterCategoryTree,
  foldText,
  visibleRows,
} from '../model/category-tree'
import CategoryDrawer from './CategoryDrawer'

// Mục '' mang tên ô ("Loại") để bỏ lọc.
const TYPE_OPTIONS = [
  { value: '', label: m.admin_catalog_col_type() },
  ...Object.entries(CATEGORY_TYPES).map(([value, type]) => ({ value, label: type.label() })),
]
const FILTER_CLASS = 'min-w-36 flex-1 sm:flex-none sm:w-48'
// Excel xuất cả cây đang lọc thành dòng phẳng; `parentName` ghép từ danh sách gốc.
const EXPORT_COLUMNS = [
  { key: 'name', label: m.admin_catalog_col_name() },
  { key: 'name_en', label: m.admin_catalog_name_en() },
  { label: m.admin_catalog_col_type(), value: (category) => CATEGORY_TYPES[category.category_type]?.label() || category.category_type },
  { key: 'parentName', label: m.admin_catalog_group_parent() },
  { label: m.admin_catalog_col_jobs(), value: (category) => category.branch_job_count ?? category.job_count },
  { label: m.admin_catalog_col_active(), value: (category) => category.status === 'active' },
]
const stop = (event) => event.stopPropagation()

function Highlight({ text, term }) {
  const index = term ? foldText(text).indexOf(foldText(term)) : -1
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-warning-soft text-inherit">{text.slice(index, index + term.length)}</mark>
      {text.slice(index + term.length)}
    </>
  )
}

/** Tab Ngành nghề: bảng cây ba cấp, tìm kiếm tự mở nhánh, ẩn/hiện có hoàn tác. */
export default function CategoryCatalog() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState({ search: '', type: '', status: 'all' })
  const [expanded, setExpanded] = useState([])
  const [editing, setEditing] = useState(null)
  const query = useQuery({ queryKey: adminCatalogKeys.categories, queryFn: getAdminJobCategories })
  const categories = useMemo(() => query.data ?? [], [query.data])
  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const term = filters.search.trim()
  const filtering = Boolean(term || filters.type || filters.status !== 'all')
  const visible = useMemo(
    () => (filtering ? filterCategoryTree(tree, categoryMatcher(filters)) : tree),
    [tree, filters, filtering],
  )
  const allBranches = useMemo(() => branchKeys(visible), [visible])
  const openKeys = new Set(filtering ? allBranches : expanded)
  const exportRows = useMemo(() => {
    const names = new Map(categories.map((category) => [category.id, category.name]))
    return visibleRows(visible, new Set(allBranches)).map((category) => ({ ...category, parentName: names.get(category.parent) }))
  }, [categories, visible, allBranches])

  const update = useMutation({
    mutationFn: ({ category, changes }) => updateAdminJobCategory(category.id, changes),
    onMutate: ({ category, changes }) => queryClient.setQueryData(
      adminCatalogKeys.categories,
      (current) => current?.map((row) => (row.id === category.id ? { ...row, ...changes } : row)),
    ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: adminCatalogKeys.categories }),
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_catalog_action_failed())),
  })
  const toggle = (category, active) => {
    update.mutate({ category, changes: { status: active ? 'active' : 'inactive' } })
    const text = active
      ? m.admin_catalog_item_shown({ name: category.name })
      : category.child_count
        ? m.admin_catalog_category_hidden_children({ name: category.name, count: category.child_count })
        : m.admin_catalog_item_hidden({ name: category.name })
    notifyWithUndo(text, () => update.mutate({ category, changes: { status: active ? 'inactive' : 'active' } }))
  }
  const toggleBranch = (key) => setExpanded((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))
  const setFilter = (changes) => setFilters((current) => ({ ...current, ...changes }))

  const columns = [
    {
      key: 'name',
      title: m.admin_catalog_col_name(),
      card: 'title',
      minWidth: 220,
      render: (category) => {
        const open = openKeys.has(category.key)
        return (
          <span className="flex min-w-0 items-center gap-1.5" style={{ paddingLeft: category.depth * 20 }}>
            {category.children ? (
              <IconButton size="sm" aria-expanded={open} label={open ? m.ui_collapse_row() : m.ui_expand_row()} disabled={filtering} onClick={() => toggleBranch(category.key)}>
                {open ? <ChevronDownIcon aria-hidden /> : <ChevronRightIcon aria-hidden />}
              </IconButton>
            ) : <span className="w-8 flex-none" />}
            {category.logo_preview && <img src={category.logo_preview} alt="" className="size-6 flex-none object-contain" />}
            <span className="min-w-0">
              <button type="button" className="text-left font-semibold" onClick={() => setEditing(category)}>
                <Highlight text={category.name} term={term} />
              </button>
              {category.name_en && <span className="block text-xs text-fg-subtle">{category.name_en}</span>}
            </span>
          </span>
        )
      },
    },
    {
      key: 'type',
      title: m.admin_catalog_col_type(),
      width: 180,
      render: (category) => <Badge tone={CATEGORY_TYPES[category.category_type].tone}>{CATEGORY_TYPES[category.category_type].label()}</Badge>,
    },
    {
      key: 'jobs',
      title: m.admin_catalog_col_jobs(),
      width: 72,
      align: 'right',
      render: (category) => (
        <span className={category.branch_job_count ? 'tabular-nums' : 'text-fg-subtle tabular-nums'}>
          {formatNumber(category.branch_job_count ?? category.job_count)}
        </span>
      ),
    },
    {
      key: 'active',
      title: m.admin_catalog_col_active(),
      width: 64,
      render: (category) => (
        <span onClick={stop}>
          <Switch size="sm" checked={category.status === 'active'} aria-label={m.admin_catalog_toggle_item({ name: category.name })} onChange={(active) => toggle(category, active)} />
        </span>
      ),
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      width: 88,
      render: (category) => (
        <span className="inline-flex">
          {CATEGORY_TYPES[category.category_type].child && (
            <IconButton size="sm" label={m.admin_catalog_add_child({ name: category.name })} onClick={() => setEditing({ parent: category.id })}>
              <GitBranchIcon aria-hidden />
            </IconButton>
          )}
          <IconButton size="sm" label={m.admin_catalog_edit_item({ name: category.name })} onClick={() => setEditing(category)}>
            <PencilIcon aria-hidden />
          </IconButton>
        </span>
      ),
    },
  ]

  return (
    <Panel flush>
      <Toolbar
        start={(
          <Input
            prefix={<SearchIcon aria-hidden />}
            placeholder={m.admin_catalog_category_search()}
            aria-label={m.admin_catalog_category_search()}
            value={filters.search}
            onChange={(event) => setFilter({ search: event.target.value })}
            onClear={() => setFilter({ search: '' })}
          />
        )}
        end={(
          <>
            {!filtering && (
              <Button onClick={() => setExpanded(expanded.length ? [] : allBranches)}>
                {expanded.length ? m.admin_catalog_collapse_all() : m.admin_catalog_expand_all()}
              </Button>
            )}
            <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => setEditing({ parent: null })}>{m.admin_catalog_add_group()}</Button>
            {/* Bộ lọc giữ trong state cục bộ nên không có liên kết chia sẻ. */}
            <DataActions
              rows={exportRows}
              columns={EXPORT_COLUMNS}
              filename="nganh-nghe"
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
          </>
        )}
      >
        <Select aria-label={m.admin_catalog_col_type()} value={filters.type} options={TYPE_OPTIONS} onChange={(type) => setFilter({ type })} className={FILTER_CLASS} />
        <Select aria-label={m.admin_catalog_status()} value={filters.status} options={STATUS_OPTIONS} onChange={(status) => setFilter({ status })} className={FILTER_CLASS} />
      </Toolbar>
      <QueryState query={query} errorTitle={m.admin_catalog_load_failed()} isEmpty={() => false}>
        {() => (
          <DataTable
            columns={columns}
            rows={visibleRows(visible, openKeys)}
            rowKey="id"
            empty={<EmptyState compact icon={<FolderTreeIcon />} title={m.admin_catalog_category_empty()} />}
            onRowClick={setEditing}
            rowProps={(category) => (category.status === 'active' ? {} : { className: 'text-fg-subtle' })}
            caption={m.admin_catalog_tab_categories()}
          />
        )}
      </QueryState>

      <CategoryDrawer category={editing} categories={categories} onClose={() => setEditing(null)} />
    </Panel>
  )
}
