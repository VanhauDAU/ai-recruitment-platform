import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useState } from 'react'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { matchesQuery } from '@/shared/lib/text'
import { Checkbox, EmptyState } from '@/shared/ui/core'
import { categoryPath, isSpecializationLeaf, nodeCheckState } from '../lib/job-category-tree'

const MAX_RESULTS = 60
const SELECT_LABELS = [m.job_category_picker_select_group, m.job_category_picker_select_job, m.job_category_picker_select_position]
const selectLabel = (depth, name) => SELECT_LABELS[Math.min(depth, SELECT_LABELS.length - 1)]({ name })

const chipClass = (active) => cx(
  'rounded-full border px-3 py-1 text-left text-sm transition disabled:cursor-not-allowed disabled:opacity-50',
  active ? 'border-brand-strong bg-brand-strong text-white' : 'border-line bg-subtle text-fg hover:border-brand-strong',
)

/**
 * Chọn một node: chọn nhiều thì mọi node (cả nhánh) đều tích được; chọn một thì chỉ lá
 * chuyên môn bấm được, các node khác bị khóa.
 */
function NodeControl({ node, depth, picker, asChip = false, children }) {
  const label = selectLabel(depth, node.name)
  if (picker.multiple) {
    const state = nodeCheckState(node.id, picker.selectedLeaves, picker.tree.leavesUnder)
    if (asChip) {
      return <button type="button" aria-label={label} aria-pressed={state.checked} onClick={() => picker.onToggle(node.id)} className={chipClass(state.checked)}>{children}</button>
    }
    return (
      <Checkbox aria-label={label} checked={state.checked} indeterminate={state.indeterminate} onChange={() => picker.onToggle(node.id)}>
        {children}
      </Checkbox>
    )
  }
  const selectable = isSpecializationLeaf(picker.tree, node)
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={picker.value === node.id}
      disabled={!selectable}
      onClick={() => picker.onPick(node.id)}
      className={chipClass(picker.value === node.id)}
    >
      {children}
    </button>
  )
}

function SearchResults({ picker, query }) {
  const { tree } = picker
  const results = []
  for (const node of tree.byId.values()) {
    if (results.length >= MAX_RESULTS) break
    const path = categoryPath(tree, node.id)
    const matches = picker.multiple
      ? matchesQuery(node.name, query)
      : isSpecializationLeaf(tree, node) && matchesQuery(path.map((item) => item.name).join(' '), query)
    if (matches) results.push({ node, path })
  }
  if (!results.length) return <EmptyState compact title={m.job_category_picker_empty()} />
  return (
    <ul className="m-0 max-h-96 list-none divide-y divide-line overflow-auto p-0" aria-label={m.job_category_picker_results_heading()}>
      {results.map(({ node, path }) => (
        <li key={node.id} className="flex flex-col items-start gap-1 px-1 py-2.5">
          <NodeControl node={node} depth={path.length - 1} picker={picker} asChip={!picker.multiple}>{node.name}</NodeControl>
          {path.length > 1 && <span className="text-xs text-fg-muted">{path.slice(0, -1).map((item) => item.name).join(' › ')}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Duyệt cây theo cấp: danh mục nghề bên trái, nghề và vị trí chuyên môn bên phải. */
export default function CategoryBrowser({ picker, query }) {
  const { tree } = picker
  const [activeId, setActiveId] = useState(picker.initialGroupId ?? tree.groups[0]?.id)
  const [detailOpen, setDetailOpen] = useState(false)
  if (query.trim()) return <SearchResults picker={picker} query={query} />

  const groups = picker.groups
  const activeGroup = groups.find((group) => group.id === activeId) || groups[0]
  const jobs = activeGroup ? picker.childrenOf(activeGroup) : []
  if (!groups.length) return <EmptyState compact title={m.job_category_picker_empty()} />

  return (
    <div className="overflow-hidden rounded-lg border border-line md:grid md:grid-cols-[260px_1fr]">
      <div className={cx('border-line md:border-r', detailOpen && 'hidden md:block')}>
        <p className="px-4 pb-1 pt-3 text-xs font-semibold text-fg-muted">{m.job_category_picker_groups_heading()}</p>
        <ul className="m-0 h-80 list-none overflow-auto p-0 md:h-96">
          {groups.map((group) => (
            <li
              key={group.id}
              onMouseEnter={() => setActiveId(group.id)}
              className={cx('flex items-center gap-2.5 pl-4', activeGroup?.id === group.id ? 'bg-brand-soft font-medium text-brand-strong' : 'hover:bg-subtle')}
            >
              {picker.multiple && <NodeControl node={group} depth={0} picker={picker} />}
              <button
                type="button"
                aria-label={m.job_category_picker_open_group({ name: group.name })}
                onClick={() => {
                  setActiveId(group.id)
                  setDetailOpen(true)
                }}
                className="flex min-w-0 flex-1 items-center gap-2 py-2.5 pr-4 text-left"
              >
                <span className="flex-1">{group.name}</span>
                <ChevronRightIcon aria-hidden className="text-fg-faint" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className={cx(detailOpen ? 'block' : 'hidden', 'md:block')}>
        <button type="button" onClick={() => setDetailOpen(false)} className="flex items-center gap-1.5 px-4 py-2 text-sm text-brand-strong md:hidden">
          <ChevronLeftIcon aria-hidden /> {m.job_category_picker_label()}
        </button>
        <div className="hidden grid-cols-[200px_1fr] px-4 pb-1 pt-3 text-xs font-semibold text-fg-muted md:grid">
          <span>{m.job_category_picker_jobs_heading()}</span>
          <span>{m.job_category_picker_positions_heading()}</span>
        </div>
        <div className="h-80 divide-y divide-line overflow-auto md:h-96">
          {jobs.map((job) => {
            const positions = picker.childrenOf(job)
            return (
              <div key={job.id} className="grid grid-cols-1 gap-2 px-4 py-3 md:grid-cols-[200px_1fr] md:gap-3">
                {picker.multiple || !positions.length
                  ? <div><NodeControl node={job} depth={1} picker={picker} asChip={!picker.multiple}>{job.name}</NodeControl></div>
                  : <span className="text-sm font-medium text-fg">{job.name}</span>}
                <div className="flex flex-wrap gap-2">
                  {positions.map((position) => (
                    <NodeControl key={position.id} node={position} depth={2} picker={picker} asChip>{position.name}</NodeControl>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
