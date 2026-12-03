import { useQuery } from '@tanstack/react-query'
import { BadgeDollarSignIcon, CircleCheckIcon, FileCheck2Icon, FileTextIcon, UploadIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { adminCvKeys, getAdminCvOverview } from '@/entities/cv/cv-template'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { formatNumber } from '@/shared/lib/format'
import { sortRows } from '@/shared/lib/sort-rows'
import { Badge, EmptyState, QueryState, SkeletonText, TextLink } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, StatTiles } from '@/shared/ui/layout'

// Mỗi việc dẫn tới đúng trang xử lý; việc bằng 0 không hiện.
const TODOS = [
  { key: 'samples_in_review', label: m.admin_cv_todo_review, hint: m.admin_cv_todo_review_hint, to: '/cv/vi-tri?tab=review' },
  { key: 'positions_without_content', label: m.admin_cv_todo_generic, hint: m.admin_cv_todo_generic_hint, to: '/cv/vi-tri' },
  { key: 'stale_template_drafts', label: m.admin_cv_todo_stale, hint: m.admin_cv_todo_stale_hint, to: '/cv/mau-cv' },
  { key: 'missing_thumbnails', label: m.admin_cv_todo_thumbnails, hint: m.admin_cv_todo_thumbnails_hint, to: '/cv/mau-cv' },
  { key: 'failed_generations_7d', label: m.admin_cv_todo_failed, hint: m.admin_cv_todo_failed_hint, to: '/cv/vi-tri?tab=review' },
]

const percent = (value) => (value === null || value === undefined ? '—' : `${value}%`)

function Todos({ counts }) {
  const todos = TODOS.filter((todo) => counts[todo.key] > 0)
  if (!todos.length) return <EmptyState compact icon={<CircleCheckIcon />} title={m.admin_cv_todo_none()} />
  return (
    <ul className="divide-y divide-line">
      {todos.map((todo) => (
        <li key={todo.key}>
          <Link to={adminPath(todo.to)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-subtle">
            <span className="min-w-0">
              <span className="block font-medium text-fg">{todo.label()}</span>
              <span className="block text-xs text-fg-muted">{todo.hint()}</span>
            </span>
            <Badge tone="warning">{counts[todo.key]}</Badge>
          </Link>
        </li>
      ))}
    </ul>
  )
}

const TOP_COLUMNS = [
  {
    key: 'name',
    title: m.admin_cv_col_template(),
    sortField: 'name',
    card: 'title',
    render: (row) => <TextLink to={adminPath(`/cv/mau-cv/${row.public_id}`)}>{row.name}</TextLink>,
  },
  { key: 'usage_count', title: m.admin_cv_col_usage(), sortField: 'usage_count', align: 'right', render: (row) => formatNumber(row.usage_count) },
  { key: 'cvs_30d', title: m.admin_cv_col_new_cvs(), sortField: 'cvs_30d', align: 'right', render: (row) => formatNumber(row.cvs_30d) },
]

function TopTemplates({ rows }) {
  const [ordering, setOrdering] = useState('')
  return (
    <DataTable
      columns={TOP_COLUMNS}
      rows={sortRows(rows, ordering)}
      ordering={ordering}
      onOrderingChange={setOrdering}
      empty={<EmptyState compact title={m.ui_empty()} />}
      caption={m.admin_cv_top_templates()}
    />
  )
}

/** Tổng quan Mẫu CV: số liệu chính, việc tồn đọng và mẫu được dùng nhiều. */
export default function AdminCvOverview() {
  const query = useQuery({ queryKey: adminCvKeys.overview(), queryFn: getAdminCvOverview })
  return (
    <QueryState query={query} skeleton={<SkeletonText lines={6} />} errorTitle={m.admin_cv_overview_error()}>
      {(data) => (
        <>
          <StatTiles
            items={[
              { key: 'published', icon: <FileTextIcon aria-hidden />, label: m.admin_cv_stat_published(), count: formatNumber(data.templates_published) },
              {
                key: 'created',
                icon: <FileCheck2Icon aria-hidden />,
                label: m.admin_cv_stat_created(),
                count: formatNumber(data.cvs_created_7d),
                hint: m.admin_cv_stat_created_hint({ count: formatNumber(data.cvs_created_30d) }),
              },
              {
                key: 'imported',
                icon: <UploadIcon aria-hidden />,
                label: m.admin_cv_stat_import(),
                count: percent(data.import_success_rate_30d),
                hint: m.admin_cv_stat_import_hint({ count: formatNumber(data.cvs_uploaded_30d) }),
              },
              {
                key: 'ai_cost',
                icon: <BadgeDollarSignIcon aria-hidden />,
                label: m.admin_cv_stat_ai_cost(),
                count: formatNumber(data.ai_cost_month_usd, { style: 'currency', currency: 'USD' }),
                hint: m.admin_cv_stat_ai_cost_hint(),
              },
            ]}
          />
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <Panel title={m.admin_cv_todos()} flush><Todos counts={data.todos} /></Panel>
            <Panel title={m.admin_cv_top_templates()} flush><TopTemplates rows={data.top_templates} /></Panel>
          </div>
        </>
      )}
    </QueryState>
  )
}
