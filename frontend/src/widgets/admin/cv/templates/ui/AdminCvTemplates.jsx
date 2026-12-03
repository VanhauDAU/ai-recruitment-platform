import { DndContext, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CopyIcon, EyeIcon, EyeOffIcon, FileTextIcon, GripVerticalIcon, PlusIcon } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { RENDERER_CONTRACTS } from '@/entities/cv/cv'
import { adminCvKeys, adminCvTemplates, duplicateAdminTemplate, reorderAdminTemplates, setAdminTemplateVisibility } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { useListParams } from '@/shared/hooks/use-list-params'
import { cx } from '@/shared/lib/cx'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, EmptyState, IconButton, QueryState, SearchInput, Segmented, Select, Skeleton, TextLink } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { TEMPLATE_STATUSES, currentRendererKey, draftVersion } from '../model/templates'
import CreateTemplateModal from './CreateTemplateModal'
import LayoutSchematic from './LayoutSchematic'

const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
const EXPORT_COLUMNS = [
  { key: 'name', label: m.admin_cv_col_name() },
  { label: m.admin_cv_col_status(), value: (row) => (TEMPLATE_STATUSES[row.lifecycle_status] || TEMPLATE_STATUSES.draft).label() },
  { label: m.admin_cv_layout(), value: (row) => RENDERER_CONTRACTS[currentRendererKey(row)]?.label || m.admin_cv_no_layout() },
  { key: 'usage_count', label: m.admin_cv_col_usage() },
]

function TemplateCard({ template, sortable, onAction }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: template.public_id, disabled: !sortable })
  const status = TEMPLATE_STATUSES[template.lifecycle_status] || TEMPLATE_STATUSES.draft
  const rendererKey = currentRendererKey(template)
  const href = adminPath(`/cv/mau-cv/${template.public_id}`)
  const published = template.lifecycle_status === 'published'
  const name = template.name
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cx('relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition hover:border-line-strong', isDragging && 'z-10 opacity-60 shadow-overlay')}
    >
      <Link to={href} tabIndex={-1} aria-hidden="true" className="block bg-subtle px-6 pt-4">
        {template.thumbnail_url
          ? <img src={template.thumbnail_url} alt="" loading="lazy" width={210} height={297} className="mx-auto aspect-[210/297] w-full rounded-t border border-b-0 border-line object-cover object-top" />
          : <LayoutSchematic rendererKey={rendererKey} className="mx-auto w-full rounded-b-none border-b-0" />}
      </Link>
      <Badge tone={status.tone} className="absolute right-2 top-2">{status.label()}</Badge>
      <div className="flex flex-1 flex-col gap-1 border-t border-line p-3">
        <TextLink to={href} quiet className="truncate font-semibold">{name}</TextLink>
        <p className="truncate text-xs text-fg-muted">
          {m.admin_cv_template_meta({ layout: RENDERER_CONTRACTS[rendererKey]?.label || m.admin_cv_no_layout(), count: template.usage_count })}
        </p>
        <div className="mt-1 flex items-center gap-1">
          <span className="flex flex-1 -space-x-1">
            {template.colors.slice(0, 6).map((color) => (
              <span key={color.public_id} title={color.name} className="size-4 rounded-full border-2 border-surface" style={{ background: color.hex_code }} />
            ))}
          </span>
          {draftVersion(template) && published && (
            <span role="img" aria-label={m.admin_cv_unpublished_changes()} title={m.admin_cv_unpublished_changes()} className="size-2 rounded-full bg-warning" />
          )}
          <IconButton size="sm" label={m.admin_cv_duplicate_named({ name })} onClick={() => onAction('duplicate', template)}>
            <CopyIcon aria-hidden />
          </IconButton>
          {template.current_published_version_id && (
            <IconButton size="sm" label={published ? m.admin_cv_hide_named({ name }) : m.admin_cv_show_named({ name })} onClick={() => onAction('visibility', template)}>
              {published ? <EyeOffIcon aria-hidden /> : <EyeIcon aria-hidden />}
            </IconButton>
          )}
          {sortable && (
            <IconButton size="sm" label={m.admin_cv_drag_named({ name })} className="cursor-grab" {...attributes} {...listeners}>
              <GripVerticalIcon aria-hidden />
            </IconButton>
          )}
        </div>
      </div>
    </article>
  )
}

function TemplateGrid({ templates, sortable, onAction, onReorder }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
  const onDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) onReorder(active.id, over.id)
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={templates.map((template) => template.public_id)} strategy={rectSortingStrategy}>
        <div className={cx(GRID, '2xl:grid-cols-6')}>
          {templates.map((template) => <TemplateCard key={template.public_id} template={template} sortable={sortable} onAction={onAction} />)}
        </div>
      </SortableContext>
    </DndContext>
  )
}

const matches = (template, { q, status, layout }) => (!q || template.name.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi')))
  && (!status || template.lifecycle_status === status)
  && (!layout || currentRendererKey(template) === layout)

/** Kho mẫu CV: lọc, kéo thả đổi thứ tự hiển thị, nhân bản, ẩn/hiện và tạo mẫu mới. */
export default function AdminCvTemplates() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const list = useListParams({ keys: ['q', 'status', 'layout', 'new'] })
  const query = useQuery({ queryKey: adminCvKeys.templates, queryFn: () => adminCvTemplates.list() })
  const templates = query.data || []
  const filters = { ...list.filters, q: list.search.trim() }
  const filtered = templates.filter((template) => matches(template, filters))
  const sortable = filtered.length === templates.length
  const setCreating = (open) => list.set({ new: open ? '1' : '' }, { replace: true })

  const act = useMutation({
    mutationFn: ({ action, template, order }) => {
      if (action === 'duplicate') return duplicateAdminTemplate(template.public_id)
      if (action === 'reorder') return reorderAdminTemplates(order)
      return setAdminTemplateVisibility(template.public_id, template.lifecycle_status !== 'published')
    },
    onMutate: ({ action, order }) => {
      if (action === 'reorder') queryClient.setQueryData(adminCvKeys.templates, (current) => order.map((id) => current.find((template) => template.public_id === id)))
    },
    onSuccess: (result, { action }) => {
      queryClient.invalidateQueries({ queryKey: adminCvKeys.templates })
      if (action === 'duplicate') navigate(adminPath(`/cv/mau-cv/${result.public_id}`))
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: adminCvKeys.templates })
      toast.error(getApiErrorMessage(error, m.admin_cv_action_failed()))
    },
  })
  const reorder = (activeId, overId) => {
    const ids = templates.map((template) => template.public_id)
    act.mutate({ action: 'reorder', order: arrayMove(ids, ids.indexOf(activeId), ids.indexOf(overId)) })
  }
  const createButton = (label) => <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => setCreating(true)}>{label}</Button>
  const counts = Object.fromEntries(Object.keys(TEMPLATE_STATUSES).map((status) => [status, templates.filter((template) => template.lifecycle_status === status).length]))

  return (
    <Panel flush>
      <Toolbar
        start={<SearchInput value={list.search} onChange={list.setSearch} aria-label={m.admin_cv_search_templates()} placeholder={m.admin_cv_search_templates()} />}
        end={(
          <>
            <DataActions
              rows={filtered}
              columns={EXPORT_COLUMNS}
              filename="mau-cv"
              exportLabel={m.admin_cv_templates_export({ count: filtered.length })}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
            {createButton(m.admin_cv_create_short())}
          </>
        )}
      >
        <Segmented
          aria-label={m.admin_cv_filter_status()}
          value={list.filters.status}
          onChange={(status) => list.set({ status })}
          options={[
            { value: '', label: m.admin_cv_filter_all(), count: templates.length },
            ...Object.entries(TEMPLATE_STATUSES).map(([value, status]) => ({ value, label: status.label(), count: counts[value] })),
          ]}
          className="max-w-full overflow-x-auto"
        />
        <Select
          aria-label={m.admin_cv_filter_layout()}
          value={list.filters.layout}
          onChange={(layout) => list.set({ layout })}
          options={[{ value: '', label: m.admin_cv_filter_any_layout() }, ...Object.values(RENDERER_CONTRACTS).map((contract) => ({ value: contract.key, label: contract.label }))]}
          className="w-full sm:w-52"
        />
      </Toolbar>
      <div className="grid gap-3 p-3">
        <p className="text-xs text-fg-muted">
          {sortable ? m.admin_cv_templates_hint_sortable() : m.admin_cv_templates_hint_filtered()} {m.admin_cv_templates_hint_draft()}
        </p>
        <QueryState
          query={query}
          skeleton={<div className={GRID}>{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} height="auto" className="block aspect-[3/4]" />)}</div>}
          errorTitle={m.admin_cv_templates_error()}
          empty={<EmptyState icon={<FileTextIcon />} title={m.admin_cv_templates_empty()} action={createButton(m.admin_cv_create_first())} />}
        >
          {filtered.length
            ? <TemplateGrid templates={filtered} sortable={sortable} onAction={(action, template) => act.mutate({ action, template })} onReorder={reorder} />
            : <EmptyState compact title={m.admin_cv_templates_no_match()} action={<Button onClick={list.clear}>{m.admin_cv_clear_filters()}</Button>} />}
        </QueryState>
      </div>
      <CreateTemplateModal open={list.filters.new === '1'} onClose={() => setCreating(false)} />
    </Panel>
  )
}
