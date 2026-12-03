import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { adminCatalogKeys, createAdminSkillGroup, updateAdminSkillGroup } from '@/entities/system/admin-catalog'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatNumber } from '@/shared/lib/format'
import { message } from '@/shared/lib/toast'
import { Badge, Button, Dialog, Input, Select, Switch } from '@/shared/ui/core'
import DataTable from '@/shared/ui/data-table/DataTable'
import InlineEdit from './InlineEdit'

/** Danh sách nhóm kỹ năng sửa ngay trên dòng; hai nhóm hệ thống chỉ xem. */
export default function SkillGroupsModal({ open, groups, loading, onClose }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminCatalogKeys.root })
  const onError = (error) => message.error(getApiErrorMessage(error, m.admin_catalog_action_failed()))
  const create = useMutation({
    mutationFn: () => createAdminSkillGroup({ name: name.trim() }),
    onSuccess: (group) => {
      setName('')
      refresh()
      message.success(m.admin_catalog_group_created({ name: group.name }))
    },
    onError,
  })
  const update = useMutation({
    mutationFn: ({ group, changes }) => updateAdminSkillGroup(group.id, changes),
    onSuccess: refresh,
    onError,
  })
  const save = (group, changes) => update.mutate({ group, changes })

  const columns = [
    {
      key: 'name',
      title: m.admin_catalog_col_name(),
      card: 'title',
      render: (group) => (group.is_system ? (
        <span className="inline-flex items-center gap-1.5">{group.name}<Badge>{m.admin_catalog_group_system()}</Badge></span>
      ) : (
        <InlineEdit value={group.name} label={m.admin_catalog_rename({ name: group.name })} onSave={(value) => save(group, { name: value })} />
      )),
    },
    {
      key: 'parent',
      title: m.admin_catalog_group_parent(),
      width: 190,
      render: (group) => (
        <Select
          size="sm"
          aria-label={m.admin_catalog_group_parent_for({ name: group.name })}
          value={group.parent ?? ''}
          options={[
            { value: '', label: m.admin_catalog_group_no_parent() },
            ...groups.filter((item) => item.id !== group.id).map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={(parent) => save(group, { parent: parent || null })}
          className="w-full"
        />
      ),
    },
    { key: 'count', title: m.admin_catalog_group_skill_count(), width: 90, align: 'right', render: (group) => formatNumber(group.skill_count) },
    {
      key: 'active',
      title: m.admin_catalog_col_active(),
      width: 64,
      render: (group) => (
        <Switch
          size="sm"
          checked={group.is_active}
          disabled={group.is_system}
          aria-label={m.admin_catalog_toggle_group({ name: group.name })}
          onChange={(active) => save(group, { is_active: active })}
        />
      ),
    },
  ]

  return (
    <Dialog open={open} onClose={onClose} title={m.admin_catalog_groups()} size="lg">
      <form
        className="mb-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (name.trim()) create.mutate()
        }}
      >
        <Input className="flex-1" value={name} maxLength={255} placeholder={m.admin_catalog_group_new()} aria-label={m.admin_catalog_group_new()} onChange={(event) => setName(event.target.value)} />
        <Button type="submit" icon={<PlusIcon aria-hidden />} loading={create.isPending}>{m.admin_catalog_group_add()}</Button>
      </form>
      <DataTable columns={columns} rows={groups} rowKey="id" loading={loading} caption={m.admin_catalog_groups()} />
    </Dialog>
  )
}
