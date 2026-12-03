import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EyeIcon, FileUserIcon, LockIcon, LockOpenIcon } from 'lucide-react'
import { useState } from 'react'
import { FittedCvPreview } from '@/entities/cv/cv'
import { adminCvKeys, getAdminUserCvs, lockAdminUserCv, unlockAdminUserCv, viewAdminUserCvContent } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Alert, Badge, Checkbox, EmptyState, IconButton, Pagination, QueryState, SearchInput, Select, Sheet } from '@/shared/ui/core'
import ActionDialog from '@/shared/ui/confirm-action/ActionDialog'
import ReasonField from '@/shared/ui/confirm-action/ReasonField'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'

const PAGE_SIZE = 20
const SOURCES = { builder: m.admin_cv_source_builder, uploaded: m.admin_cv_source_uploaded, imported: m.admin_cv_source_imported }
const STATUSES = { draft: m.admin_cv_cv_draft, published: m.admin_cv_cv_published, archived: m.admin_cv_cv_archived }
// Chỉ thông tin quản lý như trên bảng, không có nội dung CV.
const EXPORT_COLUMNS = [
  { key: 'public_id', label: m.admin_cv_col_cv_id() },
  { key: 'candidate_public_id', label: m.admin_cv_col_candidate_id() },
  { key: 'template_name', label: m.admin_cv_col_template() },
  { label: m.admin_cv_col_source(), value: (row) => SOURCES[row.source]?.() || row.source },
  { label: m.admin_cv_filter_import_failed(), value: (row) => (row.import_status === 'failed' ? row.import_failure_code || m.admin_cv_unknown() : '') },
  { key: 'language', label: m.admin_cv_col_language() },
  { label: m.admin_cv_col_status(), value: (row) => STATUSES[row.lifecycle_status]?.() || row.lifecycle_status },
  { key: 'is_locked', label: m.admin_cv_is_locked() },
  { key: 'application_count', label: m.admin_cv_col_applications() },
  { key: 'updated_at', label: m.admin_cv_col_updated() },
]
const options = (labels, allLabel) => [{ value: '', label: allLabel }, ...Object.entries(labels).map(([value, label]) => ({ value, label: label() }))]

// Xem nội dung và khóa CV đều cần lý do; lý do được ghi nhật ký.
const REASON_ACTIONS = {
  content: { title: m.admin_cv_view_content_title, submit: m.admin_cv_view_content, hint: m.admin_cv_view_content_hint },
  lock: { title: m.admin_cv_lock_title, submit: m.admin_cv_lock, hint: m.admin_cv_lock_hint, danger: true },
}

/** CV của ứng viên (chỉ thông tin quản lý): lọc, xem nội dung có lý do, khóa/mở khóa chia sẻ công khai. */
export default function AdminCvUserCvs() {
  const queryClient = useQueryClient()
  const list = useListParams({ keys: ['q', 'source', 'status', 'import_failed', 'locked'] })
  const form = useAppForm({ defaultValues: { reason: '' } })
  const [action, setAction] = useState(null)
  const [content, setContent] = useState(null)
  const query = useQuery({ queryKey: adminCvKeys.userCvList(list.params), queryFn: () => getAdminUserCvs(list.params), placeholderData: keepPreviousData })
  const closeAction = () => {
    form.reset({ reason: '' })
    setAction(null)
  }
  const submit = useMutation({
    mutationFn: ({ kind, row, reason }) => {
      if (kind === 'content') return viewAdminUserCvContent(row.public_id, reason)
      if (kind === 'lock') return lockAdminUserCv(row.public_id, reason)
      return unlockAdminUserCv(row.public_id)
    },
    onSuccess: (result, { kind, row }) => {
      if (kind === 'content') setContent({ ...result, public_id: row.public_id })
      else {
        queryClient.invalidateQueries({ queryKey: adminCvKeys.userCvs })
        toast.success(kind === 'lock' ? m.admin_cv_locked() : m.admin_cv_unlocked())
      }
      closeAction()
    },
    onError: (error) => toast.error(getApiErrorMessage(error, m.admin_cv_action_failed())),
  })

  const columns = [
    {
      key: 'public_id',
      title: m.admin_cv_col_cv_id(),
      card: 'title',
      render: (row) => (
        <span className="flex flex-wrap items-center gap-1 font-mono text-xs">
          {row.public_id}
          {row.is_locked && <Badge tone="danger" icon={<LockIcon aria-hidden />}>{m.admin_cv_is_locked()}</Badge>}
        </span>
      ),
    },
    { key: 'candidate_public_id', title: m.admin_cv_col_candidate_id(), render: (row) => <span className="font-mono text-xs">{row.candidate_public_id}</span> },
    { key: 'template_name', title: m.admin_cv_col_template(), render: (row) => row.template_name || '—' },
    {
      key: 'source',
      title: m.admin_cv_col_source(),
      render: (row) => (
        <span className="flex flex-wrap gap-1">
          <Badge>{SOURCES[row.source]?.() || row.source}</Badge>
          {row.import_status === 'failed' && <Badge tone="danger">{m.admin_cv_import_error({ code: row.import_failure_code || m.admin_cv_unknown() })}</Badge>}
        </span>
      ),
    },
    { key: 'language', title: m.admin_cv_col_language() },
    { key: 'lifecycle_status', title: m.admin_cv_col_status(), render: (row) => STATUSES[row.lifecycle_status]?.() || row.lifecycle_status },
    { key: 'application_count', title: m.admin_cv_col_applications(), align: 'right', render: (row) => formatNumber(row.application_count) },
    { key: 'updated_at', title: m.admin_cv_col_updated(), render: (row) => formatDate(row.updated_at) },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <span className="flex justify-end gap-1">
          <IconButton size="sm" label={m.admin_cv_view_content_named({ id: row.public_id })} onClick={() => setAction({ kind: 'content', row })}><EyeIcon aria-hidden /></IconButton>
          {row.is_locked
            ? <IconButton size="sm" label={m.admin_cv_unlock_named({ id: row.public_id })} onClick={() => submit.mutate({ kind: 'unlock', row })}><LockOpenIcon aria-hidden /></IconButton>
            : <IconButton size="sm" danger label={m.admin_cv_lock_named({ id: row.public_id })} onClick={() => setAction({ kind: 'lock', row })}><LockIcon aria-hidden /></IconButton>}
        </span>
      ),
    },
  ]
  const table = (rows) => (
    <DataTable columns={columns} rows={rows} loading={query.isPending} caption={m.admin_cv_tab_user_cvs()} className={query.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined} />
  )
  const cvs = query.data?.results || []
  const toggle = (key) => (checked) => list.set({ [key]: checked ? 'true' : '' })
  const reasonAction = action && REASON_ACTIONS[action.kind]

  return (
    <>
      <Alert tone="info" title={m.admin_cv_user_cvs_hint()} />
      <Panel flush>
        <Toolbar
          start={<SearchInput value={list.search} onChange={list.setSearch} aria-label={m.admin_cv_search_cvs()} placeholder={m.admin_cv_search_cvs()} />}
          end={(
            <DataActions
              rows={cvs}
              columns={EXPORT_COLUMNS}
              filename={`cv-ung-vien-trang-${list.page}`}
              exportLabel={m.admin_cv_user_cvs_export({ count: cvs.length, page: list.page })}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
          )}
        >
          <Select aria-label={m.admin_cv_col_source()} value={list.filters.source} onChange={(source) => list.set({ source })} options={options(SOURCES, m.admin_cv_any_source())} className="w-full sm:w-40" />
          <Select aria-label={m.admin_cv_col_status()} value={list.filters.status} onChange={(status) => list.set({ status })} options={options(STATUSES, m.admin_cv_any_status())} className="w-full sm:w-40" />
          <Checkbox checked={list.filters.import_failed === 'true'} onChange={toggle('import_failed')}>{m.admin_cv_filter_import_failed()}</Checkbox>
          <Checkbox checked={list.filters.locked === 'true'} onChange={toggle('locked')}>{m.admin_cv_is_locked()}</Checkbox>
        </Toolbar>
        <QueryState query={query} skeleton={table([])} errorTitle={m.admin_cv_user_cvs_error()} empty={<EmptyState icon={<FileUserIcon />} title={m.ui_no_results()} />}>
          {(page) => table(page.results)}
        </QueryState>
        {query.data?.count > PAGE_SIZE && (
          <div className="border-t border-line px-4 py-3">
            <Pagination page={list.page} pageSize={PAGE_SIZE} total={query.data.count} onChange={list.setPage} />
          </div>
        )}
      </Panel>
      <ActionDialog
        open={Boolean(reasonAction)}
        form={form}
        title={reasonAction?.title({ id: action.row.public_id })}
        submitLabel={reasonAction?.submit()}
        tone={reasonAction?.danger ? 'danger' : 'default'}
        loading={submit.isPending}
        onCancel={closeAction}
        onSubmit={({ reason }) => submit.mutate({ kind: action.kind, row: action.row, reason: reason.trim() })}
      >
        {reasonAction && <p className="text-sm text-fg-muted">{reasonAction.hint()}</p>}
        <ReasonField minLength={10} maxLength={255} placeholder={m.admin_cv_reason_placeholder()} />
      </ActionDialog>
      <Sheet open={Boolean(content)} size="lg" title={content && m.admin_cv_content_title({ id: content.public_id })} onClose={() => setContent(null)}>
        {content && <FittedCvPreview document={content.document} rendererKey={content.renderer_key} />}
      </Sheet>
    </>
  )
}
