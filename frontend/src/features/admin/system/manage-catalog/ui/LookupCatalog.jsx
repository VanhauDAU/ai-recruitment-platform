import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownIcon, ArrowUpIcon, ListIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { useState } from 'react'
import {
  adminCatalogKeys,
  createAdminLookup,
  getAdminLookup,
  reorderAdminBenefits,
  updateAdminLookup,
} from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { toast } from '@/shared/lib/toast'
import { Button, EmptyState, IconButton, Input, QueryState, Select, Switch } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel, Toolbar } from '@/shared/ui/layout'
import { BENEFIT_CATEGORIES, LOOKUPS, notifyWithUndo } from '../model/catalog'
import { foldText } from '../model/category-tree'
import InlineEdit from './InlineEdit'

/**
 * Danh mục nhỏ (phúc lợi, lĩnh vực công ty, ngôn ngữ): thêm ở thanh trên, sửa ngay trên
 * dòng, ẩn/hiện có hoàn tác; phúc lợi có thêm nhóm và thứ tự hiển thị.
 */
export default function LookupCatalog({ kind }) {
  const config = LOOKUPS[kind]
  const queryClient = useQueryClient()
  const key = adminCatalogKeys.lookup(kind)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState({ name: '', extra: config.extra === 'category' ? 'other' : '' })
  const query = useQuery({ queryKey: key, queryFn: ({ signal }) => getAdminLookup(kind, { signal }) })
  const rows = query.data ?? []
  const term = foldText(search.trim())
  const visible = term ? rows.filter((row) => foldText(row.name).includes(term)) : rows
  const reorderable = config.reorder && !term
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })
  const onError = (error) => {
    refresh()
    toast.error(getApiErrorMessage(error, m.admin_catalog_action_failed()))
  }

  const create = useMutation({
    mutationFn: () => createAdminLookup(kind, { name: draft.name.trim(), ...(config.extra && { [config.extra]: draft.extra.trim() }) }),
    onSuccess: (row) => {
      setDraft((current) => ({ ...current, name: '', extra: config.extra === 'category' ? current.extra : '' }))
      refresh()
      toast.success(m.admin_catalog_item_created({ name: row.name }))
    },
    onError,
  })
  const update = useMutation({
    mutationFn: ({ row, changes }) => updateAdminLookup(kind, row.id, changes),
    onMutate: ({ row, changes }) => queryClient.setQueryData(key, (current) => current?.map((item) => (item.id === row.id ? { ...item, ...changes } : item))),
    onSuccess: refresh,
    onError,
  })
  const reorder = useMutation({
    mutationFn: (ids) => reorderAdminBenefits(ids),
    onMutate: (ids) => queryClient.setQueryData(key, (current = []) => ids.map((id) => current.find((item) => item.id === id))),
    onSuccess: (saved) => queryClient.setQueryData(key, saved),
    onError,
  })
  const move = (index, step) => {
    const ids = rows.map((row) => row.id)
    ;[ids[index], ids[index + step]] = [ids[index + step], ids[index]]
    reorder.mutate(ids)
  }
  const toggle = (row, active) => {
    update.mutate({ row, changes: { is_active: active } })
    notifyWithUndo(
      active ? m.admin_catalog_item_shown({ name: row.name }) : m.admin_catalog_item_hidden({ name: row.name }),
      () => update.mutate({ row, changes: { is_active: !active } }),
    )
  }
  const rename = (row, field, value) => update.mutate({ row, changes: { [field]: value } })

  const columns = [
    {
      key: 'name',
      title: m.admin_catalog_col_name(),
      card: 'title',
      render: (row) => <InlineEdit value={row.name} className="font-semibold" label={m.admin_catalog_rename({ name: row.name })} onSave={(value) => rename(row, 'name', value)} />,
    },
    config.extra === 'category' && {
      key: 'category',
      title: m.admin_catalog_benefit_category(),
      width: 220,
      render: (row) => (
        <Select
          size="sm"
          aria-label={m.admin_catalog_benefit_category_for({ name: row.name })}
          value={row.category}
          options={BENEFIT_CATEGORIES}
          onChange={(category) => update.mutate({ row, changes: { category } })}
          className="w-full max-w-48"
        />
      ),
    },
    config.extra === 'code' && {
      key: 'code',
      title: m.admin_catalog_language_code(),
      width: 130,
      render: (row) => <InlineEdit value={row.code} maxLength={20} className="font-mono text-[13px]" label={m.admin_catalog_edit_code({ name: row.name })} onSave={(value) => rename(row, 'code', value)} />,
    },
    { key: 'usage', title: m.admin_catalog_col_usage(), width: 200, render: (row) => <span className="text-fg-subtle">{config.usage(row)}</span> },
    {
      key: 'active',
      title: m.admin_catalog_col_active(),
      width: 64,
      render: (row) => <Switch size="sm" checked={row.is_active} aria-label={m.admin_catalog_toggle_item({ name: row.name })} onChange={(active) => toggle(row, active)} />,
    },
    reorderable && {
      key: 'order',
      title: '',
      width: 80,
      card: 'plain',
      render: (row) => {
        const index = rows.indexOf(row)
        return (
          <span className="inline-flex">
            <IconButton size="sm" label={m.admin_catalog_move_up({ name: row.name })} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)}>
              <ArrowUpIcon aria-hidden />
            </IconButton>
            <IconButton size="sm" label={m.admin_catalog_move_down({ name: row.name })} disabled={index === rows.length - 1 || reorder.isPending} onClick={() => move(index, 1)}>
              <ArrowDownIcon aria-hidden />
            </IconButton>
          </span>
        )
      },
    },
  ].filter(Boolean)
  const exportColumns = [
    { key: 'name', label: m.admin_catalog_col_name() },
    config.extra === 'category' && {
      label: m.admin_catalog_benefit_category(),
      value: (row) => BENEFIT_CATEGORIES.find((item) => item.value === row.category)?.label || row.category,
    },
    config.extra === 'code' && { key: 'code', label: m.admin_catalog_language_code() },
    { label: m.admin_catalog_col_usage(), value: config.usage },
    { key: 'is_active', label: m.admin_catalog_col_active() },
  ].filter(Boolean)

  return (
    <Panel flush>
      <Toolbar
        start={(
          <Input
            prefix={<SearchIcon aria-hidden />}
            placeholder={m.admin_catalog_lookup_search()}
            aria-label={m.admin_catalog_lookup_search()}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onClear={() => setSearch('')}
          />
        )}
        end={(
          <>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (draft.name.trim() && (!config.extra || draft.extra.trim())) create.mutate()
              }}
            >
              <Input className="min-w-48 flex-1" value={draft.name} maxLength={255} placeholder={config.placeholder()} aria-label={config.placeholder()} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              {config.extra === 'category' && (
                <Select aria-label={m.admin_catalog_benefit_category()} value={draft.extra} options={BENEFIT_CATEGORIES} onChange={(extra) => setDraft({ ...draft, extra })} className="w-44" />
              )}
              {config.extra === 'code' && (
                <Input className="w-28" value={draft.extra} maxLength={20} placeholder={m.admin_catalog_language_code()} aria-label={m.admin_catalog_language_code()} onChange={(event) => setDraft({ ...draft, extra: event.target.value })} />
              )}
              <Button type="submit" variant="primary" icon={<PlusIcon aria-hidden />} loading={create.isPending}>{m.admin_catalog_add()}</Button>
            </form>
            {/* Ô tìm giữ trong state cục bộ nên không có liên kết chia sẻ. */}
            <DataActions
              rows={visible}
              columns={exportColumns}
              filename={config.file}
              onRefresh={() => query.refetch()}
              refreshing={query.isFetching}
            />
          </>
        )}
      />
      {reorderable && <p className="px-3 pt-2 text-xs text-fg-subtle">{m.admin_catalog_benefit_order_help()}</p>}
      <QueryState query={query} errorTitle={m.admin_catalog_load_failed()} isEmpty={() => false}>
        {() => (
          <DataTable
            columns={columns}
            rows={visible}
            rowKey="id"
            empty={<EmptyState compact icon={<ListIcon />} title={term ? m.admin_catalog_empty_search_items({ query: search.trim() }) : m.admin_catalog_empty_items()} />}
            rowProps={(row) => (row.is_active ? {} : { className: 'text-fg-subtle' })}
            caption={config.title()}
          />
        )}
      </QueryState>
    </Panel>
  )
}
