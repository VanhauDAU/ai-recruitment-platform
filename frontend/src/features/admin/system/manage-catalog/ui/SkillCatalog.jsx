import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PlusIcon, TagsIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useAdminAccess } from '@/entities/account/admin-access'
import { useSession } from '@/entities/account/session'
import {
  adminCatalogKeys,
  bulkUpdateAdminSkills,
  getAdminSkillGroups,
  getAdminSkills,
  getAdminSkillSummary,
  updateAdminSkill,
} from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useListParams } from '@/shared/hooks/use-list-params'
import { toast } from '@/shared/lib/toast'
import { Button, Combobox, EmptyState, Pagination, QueryState } from '@/shared/ui/core'
import DataActions from '@/shared/ui/data-table/DataActions'
import DataTable from '@/shared/ui/data-table/DataTable'
import { Panel } from '@/shared/ui/layout'
import {
  DEFAULT_SKILL_ORDERING,
  PAGE_SIZE,
  SKILL_FILTER_KEYS,
  emptyText,
  groupOptions,
  notifyWithUndo,
  skillListParams,
  skillOrdering,
} from '../model/catalog'
import { SKILL_EXPORT_COLUMNS, skillColumns } from './skill-columns'
import SkillDrawer from './SkillDrawer'
import SkillGroupsModal from './SkillGroupsModal'
import SkillMergeModal from './SkillMergeModal'
import SkillToolbar from './SkillToolbar'

const isTyping = (target) => target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)

/** Tab Kỹ năng: dọn danh mục bằng bộ lọc "Cần dọn", gán nhóm tại chỗ, chọn nhiều, gộp. */
export default function SkillCatalog() {
  const queryClient = useQueryClient()
  const { user } = useSession()
  const { isSuperuser } = useAdminAccess(user)
  const list = useListParams({ keys: SKILL_FILTER_KEYS })
  const searchRef = useRef(null)
  const [selection, setSelection] = useState({ key: '', ids: [] })
  const [editing, setEditing] = useState(null)
  const [merging, setMerging] = useState(null)
  const [groupsOpen, setGroupsOpen] = useState(false)
  const params = skillListParams(list.filters, list.page)
  // Chọn theo trang đang xem: đổi bộ lọc/trang/thứ tự thì lựa chọn cũ tự hết hiệu lực.
  const listKey = JSON.stringify(params)
  const selected = selection.key === listKey ? selection.ids : []
  const setSelected = (ids) => setSelection({ key: listKey, ids })

  const skillsQuery = useQuery({
    queryKey: adminCatalogKeys.skills(params),
    queryFn: ({ signal }) => getAdminSkills(params, { signal }),
    placeholderData: keepPreviousData,
  })
  const summaryQuery = useQuery({ queryKey: adminCatalogKeys.skillSummary, queryFn: getAdminSkillSummary })
  const groupsQuery = useQuery({ queryKey: adminCatalogKeys.skillGroups, queryFn: getAdminSkillGroups })
  const skills = skillsQuery.data?.results ?? []
  const groups = groupsQuery.data ?? []
  const options = groupOptions(groups)

  useEffect(() => {
    const focusSearch = (event) => {
      if (event.key !== '/' || isTyping(event.target)) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    document.addEventListener('keydown', focusSearch)
    return () => document.removeEventListener('keydown', focusSearch)
  }, [])

  const refresh = () => queryClient.invalidateQueries({ queryKey: adminCatalogKeys.root })
  const onError = (error) => {
    refresh()
    toast.error(getApiErrorMessage(error, m.admin_catalog_action_failed()))
  }

  const update = useMutation({
    mutationFn: ({ skill, changes }) => updateAdminSkill(skill.id, changes),
    onMutate: ({ skill, changes }) => queryClient.setQueryData(adminCatalogKeys.skills(params), (current) => current && {
      ...current,
      results: current.results.map((row) => (row.id === skill.id ? { ...row, ...changes } : row)),
    }),
    onSuccess: refresh,
    onError,
  })
  const bulk = useMutation({
    mutationFn: ({ ids, changes }) => bulkUpdateAdminSkills(ids, changes),
    onSuccess: refresh,
    onError,
  })

  const toggleActive = (skill, active) => {
    update.mutate({ skill, changes: { is_active: active } })
    notifyWithUndo(
      active ? m.admin_catalog_item_shown({ name: skill.name }) : m.admin_catalog_item_hidden({ name: skill.name }),
      () => update.mutate({ skill, changes: { is_active: !active } }),
    )
  }
  const assignGroup = (skill, groupId) => {
    const group = groups.find((item) => item.id === groupId)
    update.mutate({ skill, changes: { group: groupId, group_name: group?.name } })
    notifyWithUndo(
      m.admin_catalog_skill_grouped({ name: skill.name, group: group?.name ?? '' }),
      () => update.mutate({ skill, changes: { group: null, group_name: '' } }),
    )
  }
  const bulkUpdate = (changes, text, undoChanges) => {
    const ids = selected
    bulk.mutate({ ids, changes })
    setSelected([])
    if (undoChanges) notifyWithUndo(text, () => bulk.mutate({ ids, changes: undoChanges }))
    else toast.success(text)
  }

  const count = selected.length
  const bulkActions = (
    <>
      <Combobox
        size="sm"
        placeholder={m.admin_catalog_bulk_group()}
        aria-label={m.admin_catalog_bulk_group()}
        options={options}
        value=""
        onChange={(group) => group && bulkUpdate({ group }, m.admin_catalog_bulk_grouped({ count }))}
        className="w-44"
      />
      <Button size="sm" onClick={() => bulkUpdate({ is_active: false }, m.admin_catalog_bulk_hidden({ count }), { is_active: true })}>
        {m.admin_catalog_hide()}
      </Button>
      <Button size="sm" onClick={() => bulkUpdate({ is_active: true }, m.admin_catalog_bulk_shown({ count }))}>{m.admin_catalog_show()}</Button>
    </>
  )
  const filtered = list.filters.cleanup || list.filters.q
  const empty = (
    <EmptyState
      compact
      icon={<TagsIcon />}
      title={emptyText(list.filters)}
      action={!filtered && <Button variant="primary" icon={<PlusIcon aria-hidden />} onClick={() => setEditing({})}>{m.admin_catalog_add_skill()}</Button>}
    />
  )
  const table = (rows) => (
    <DataTable
      columns={skillColumns({ options, onEdit: setEditing, onAssignGroup: assignGroup, onToggle: toggleActive })}
      rows={rows}
      rowKey="id"
      loading={skillsQuery.isPending}
      empty={empty}
      ordering={list.filters.ordering || DEFAULT_SKILL_ORDERING}
      onOrderingChange={(next) => list.setOrdering(skillOrdering(next))}
      selectedKeys={selected}
      onSelectionChange={setSelected}
      bulkActions={bulkActions}
      onRowClick={setEditing}
      rowProps={(skill) => (skill.is_active ? {} : { className: 'text-fg-subtle' })}
      caption={m.admin_catalog_tab_skills()}
      className={skillsQuery.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
    />
  )
  const editingIndex = editing?.id ? skills.findIndex((skill) => skill.id === editing.id) : -1

  return (
    <Panel flush>
      <SkillToolbar
        list={list}
        summary={summaryQuery.data}
        options={options}
        searchRef={searchRef}
        onAdd={() => setEditing({})}
        onGroups={() => setGroupsOpen(true)}
        dataActions={(
          <DataActions
            rows={skills}
            columns={SKILL_EXPORT_COLUMNS}
            filename={`ky-nang-trang-${list.page}`}
            onRefresh={() => Promise.all([skillsQuery.refetch(), summaryQuery.refetch()])}
            refreshing={skillsQuery.isFetching || summaryQuery.isFetching}
          />
        )}
      />
      <QueryState query={skillsQuery} skeleton={table([])} errorTitle={m.admin_catalog_load_failed()} isEmpty={() => false}>
        {() => table(skills)}
      </QueryState>
      {skillsQuery.data?.count > PAGE_SIZE && (
        <div className="border-t border-line px-4 py-3">
          <Pagination page={list.page} pageSize={PAGE_SIZE} total={skillsQuery.data.count} onChange={list.setPage} />
        </div>
      )}

      <SkillDrawer
        skill={editing}
        groups={groups}
        nextSkill={editingIndex >= 0 ? skills[editingIndex + 1] : undefined}
        canMerge={isSuperuser}
        onClose={() => setEditing(null)}
        onSaved={(next) => {
          refresh()
          setEditing(next ?? null)
        }}
        onMerge={setMerging}
      />
      <SkillMergeModal
        source={merging}
        onClose={() => setMerging(null)}
        onMerged={(target) => {
          setMerging(null)
          setEditing(null)
          refresh()
          toast.success(m.admin_catalog_merged({ name: target.name }))
        }}
      />
      <SkillGroupsModal open={groupsOpen} groups={groups} loading={groupsQuery.isPending} onClose={() => setGroupsOpen(false)} />
    </Panel>
  )
}
