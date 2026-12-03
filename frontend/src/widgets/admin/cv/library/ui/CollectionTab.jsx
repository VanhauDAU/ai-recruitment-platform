import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { adminCvKeys, adminCvCategories, adminCvColors } from '@/entities/cv/cv-template'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { formatNumber } from '@/shared/lib/format'
import { sortRows } from '@/shared/lib/sort-rows'
import { toast } from '@/shared/lib/toast'
import { Badge, Button, ColorField, Dialog, EmptyState, FormField, IconButton, Input, Select, Switch } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import { contrastRatio } from '../model/contrast'

const CATEGORY_TYPES = { style: m.admin_cv_category_style, feature: m.admin_cv_category_feature, audience: m.admin_cv_category_audience }
const HEX = /^#[0-9A-Fa-f]{6}$/
const required = { required: m.admin_cv_required() }

function ContrastBadges({ hex }) {
  return (
    <span className="flex flex-wrap gap-1">
      {[['#FFFFFF', m.admin_cv_contrast_white()], ['#000000', m.admin_cv_contrast_black()]].map(([text, label]) => {
        const ratio = contrastRatio(hex, text)
        const passes = ratio >= 4.5
        return <Badge key={text} tone={passes ? 'success' : 'neutral'}>{`${label} ${ratio.toFixed(1)}${passes ? ' · AA' : ''}`}</Badge>
      })}
    </span>
  )
}

const COLLECTIONS = {
  colors: {
    api: adminCvColors,
    title: m.admin_cv_library_colors,
    defaults: { name: '', hex_code: '#00A66A' },
    fields: () => (
      <>
        <FormField name="name" label={m.admin_cv_color_name()} rules={required}><Input /></FormField>
        <FormField name="hex_code" label={m.admin_cv_color_hex()} rules={{ ...required, pattern: { value: HEX, message: m.admin_cv_color_hex_pattern() } }}><ColorField /></FormField>
      </>
    ),
    columns: [
      {
        key: 'name',
        title: m.admin_cv_library_colors(),
        sortField: 'name',
        card: 'title',
        render: (row) => (
          <span className="flex items-center gap-2">
            <span className="size-6 shrink-0 rounded border border-line" style={{ background: row.hex_code }} />
            {row.name}
          </span>
        ),
      },
      { key: 'hex_code', title: m.admin_cv_col_hex(), sortField: 'hex_code', render: (row) => <code className="text-xs">{row.hex_code}</code> },
      { key: 'contrast', title: m.admin_cv_col_contrast(), render: (row) => <ContrastBadges hex={row.hex_code} /> },
    ],
  },
  categories: {
    api: adminCvCategories,
    title: m.admin_cv_categories,
    defaults: { category_type: 'style', name: '', slug: '' },
    fields: () => (
      <>
        <FormField name="category_type" label={m.admin_cv_col_group()} rules={required}>
          <Select options={Object.entries(CATEGORY_TYPES).map(([value, label]) => ({ value, label: label() }))} />
        </FormField>
        <FormField name="name" label={m.admin_cv_col_name()} rules={required}><Input /></FormField>
        <FormField name="slug" label="Slug"><Input /></FormField>
      </>
    ),
    columns: [
      { key: 'name', title: m.admin_cv_col_name(), sortField: 'name', card: 'title' },
      { key: 'category_type', title: m.admin_cv_col_group(), sortField: 'category_type', render: (row) => CATEGORY_TYPES[row.category_type]?.() || row.category_type },
      { key: 'slug', title: 'Slug', sortField: 'slug' },
    ],
  },
}

function EditDialog({ config, editing, saving, form, onClose, onSubmit }) {
  const formId = useId()
  const title = config.title().toLowerCase()
  return (
    <Dialog
      open={Boolean(editing)}
      onClose={onClose}
      title={editing?.public_id ? m.admin_cv_library_edit({ title }) : m.admin_cv_library_add({ title })}
      dismissible={!saving}
      footer={(
        <>
          <Button onClick={onClose} disabled={saving}>{m.common_action_cancel()}</Button>
          <Button type="submit" form={formId} variant="primary" loading={saving}>{m.admin_cv_save()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id={formId} noValidate className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>{config.fields()}</form>
      </FormProvider>
    </Dialog>
  )
}

/** Màu hoặc danh mục của thư viện: bảng sắp xếp được, bật/tắt hiển thị, thêm/sửa/xóa. */
export default function CollectionTab({ kind }) {
  const config = COLLECTIONS[kind]
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: config.defaults })
  const [editing, setEditing] = useState(null)
  const [ordering, setOrdering] = useState('')
  const queryKey = adminCvKeys.library(kind)
  const query = useQuery({ queryKey, queryFn: () => config.api.list() })
  const run = useMutation({
    mutationFn: ({ action, row, values }) => {
      if (action === 'remove') return config.api.remove(row.public_id)
      if (action === 'update') return config.api.update(row.public_id, values)
      return config.api.create(values)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey })
      setEditing(null)
      toast.success(m.admin_cv_saved())
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) toast.error(getApiErrorMessage(error, m.admin_cv_save_failed()))
    },
  })
  const open = (row) => {
    form.reset(row ? Object.fromEntries(Object.keys(config.defaults).map((key) => [key, row[key] ?? ''])) : config.defaults)
    setEditing(row || {})
  }
  const columns = [
    ...config.columns,
    { key: 'template_count', title: m.admin_cv_col_template_count(), sortField: 'template_count', align: 'right', render: (row) => formatNumber(row.template_count) },
    {
      key: 'is_active',
      title: m.admin_cv_col_visible(),
      sortField: 'is_active',
      render: (row) => (
        <Switch size="sm" checked={row.is_active} aria-label={m.admin_cv_visible_named({ name: row.name })} onChange={(isActive) => run.mutate({ action: 'update', row, values: { is_active: isActive } })} />
      ),
    },
    {
      key: 'actions',
      title: '',
      align: 'right',
      card: 'plain',
      render: (row) => (
        <span className="flex justify-end gap-1">
          <IconButton size="sm" label={m.admin_cv_edit_named({ name: row.name })} onClick={() => open(row)}><PencilIcon aria-hidden /></IconButton>
          <IconButton
            size="sm"
            danger
            label={row.template_count > 0 ? m.admin_cv_library_in_use() : m.admin_cv_delete_named({ name: row.name })}
            disabled={row.template_count > 0}
            onClick={() => run.mutate({ action: 'remove', row })}
          >
            <Trash2Icon aria-hidden />
          </IconButton>
        </span>
      ),
    },
  ]

  return (
    <Panel flush title={config.title()} actions={<Button size="sm" variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => open(null)}>{m.admin_cv_add()}</Button>}>
      <DataTable
        columns={columns}
        rows={sortRows(query.data || [], ordering)}
        loading={query.isPending}
        ordering={ordering}
        onOrderingChange={setOrdering}
        empty={<EmptyState compact title={query.isError ? m.ui_load_failed() : m.ui_empty()} />}
        caption={config.title()}
      />
      <EditDialog config={config} editing={editing} saving={run.isPending} form={form} onClose={() => setEditing(null)} onSubmit={(values) => run.mutate({ action: editing?.public_id ? 'update' : 'create', row: editing, values })} />
    </Panel>
  )
}
