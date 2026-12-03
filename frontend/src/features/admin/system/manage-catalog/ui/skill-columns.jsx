import { m } from '@/shared/config/i18n'
import { formatDate, formatNumber } from '@/shared/lib/format'
import { Badge, Combobox, Switch } from '@/shared/ui/core'
import { SOURCE_LABELS, usageText } from '../model/catalog'

// Ô có control riêng: không để cú bấm (kể cả trong popup portal) mở ngăn sửa của dòng.
const stop = (event) => event.stopPropagation()

function aliasesCell(aliases) {
  if (!aliases.length) return <span className="text-fg-subtle">—</span>
  const rest = aliases.slice(2)
  return (
    <span className="flex flex-wrap gap-1">
      {aliases.slice(0, 2).map((alias) => <Badge key={alias}>{alias}</Badge>)}
      {rest.length > 0 && <Badge title={rest.join(', ')}>+{rest.length}</Badge>}
    </span>
  )
}

/** Cột Excel của bảng kỹ năng: chữ thuần, cùng nhãn với bảng. */
export const SKILL_EXPORT_COLUMNS = [
  { key: 'name', label: m.admin_catalog_col_name() },
  { key: 'group_name', label: m.admin_catalog_col_group() },
  { key: 'aliases', label: m.admin_catalog_col_aliases() },
  { label: m.admin_catalog_source(), value: (skill) => SOURCE_LABELS[skill.source]?.() || skill.source },
  { key: 'created_at', label: m.admin_catalog_col_created() },
  { key: 'usage_total', label: m.admin_catalog_col_usage() },
  { key: 'is_active', label: m.admin_catalog_col_active() },
]

/** Cột bảng kỹ năng; tên, ngày thêm và lượt dùng sắp xếp phía server. */
export function skillColumns({ options, onEdit, onAssignGroup, onToggle }) {
  return [
    {
      key: 'name',
      title: m.admin_catalog_col_name(),
      sortField: 'name',
      card: 'title',
      minWidth: 180,
      render: (skill) => (
        <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <button type="button" className="text-left font-semibold" onClick={() => onEdit(skill)}>{skill.name}</button>
          {skill.source !== 'seed' && <span className="text-xs text-fg-subtle">{SOURCE_LABELS[skill.source]()}</span>}
        </span>
      ),
    },
    {
      key: 'group',
      title: m.admin_catalog_col_group(),
      width: 200,
      render: (skill) => (skill.group ? skill.group_name : (
        <span onClick={stop}>
          <Combobox
            size="sm"
            placeholder={m.admin_catalog_choose_group()}
            aria-label={m.admin_catalog_choose_group_for({ name: skill.name })}
            options={options}
            value=""
            onChange={(groupId) => groupId && onAssignGroup(skill, groupId)}
            className="w-full max-w-44"
          />
        </span>
      )),
    },
    { key: 'aliases', title: m.admin_catalog_col_aliases(), render: (skill) => aliasesCell(skill.aliases) },
    {
      key: 'created_at',
      title: m.admin_catalog_col_created(),
      sortField: 'created_at',
      width: 110,
      render: (skill) => <span className="text-fg-muted tabular-nums">{formatDate(skill.created_at)}</span>,
    },
    {
      key: 'usage',
      title: m.admin_catalog_col_usage(),
      sortField: 'usage',
      width: 80,
      align: 'right',
      render: (skill) => (
        <span title={usageText(skill.usage)} className={skill.usage_total ? 'tabular-nums' : 'text-fg-subtle tabular-nums'}>
          {formatNumber(skill.usage_total)}
        </span>
      ),
    },
    {
      key: 'active',
      title: m.admin_catalog_col_active(),
      width: 64,
      render: (skill) => (
        <span onClick={stop}>
          <Switch size="sm" checked={skill.is_active} aria-label={m.admin_catalog_toggle_item({ name: skill.name })} onChange={(active) => onToggle(skill, active)} />
        </span>
      ),
    },
  ]
}
