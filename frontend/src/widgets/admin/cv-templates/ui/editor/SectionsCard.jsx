import { ArrowDownIcon, ArrowLeftRightIcon, ArrowUpIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react'
import { useState } from 'react'
import { SECTION_REGISTRY, getRendererContract, getSectionDisplayName } from '@/entities/cv/cv'
import { getRegionLabel } from '@/features/common/cv/edit-cv-draft'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Button, Field, IconButton, Menu, Select, Slider } from '@/shared/ui/core'
import { Panel } from '@/shared/ui/layout'
import { SECTION_STATES, resizablePair, sectionFlags, sectionState } from '../../model/templates'

const IDENTITY = ['nameplate', 'contact']
const nameOf = (key) => getSectionDisplayName(key, 'vi-VN')
const STATE_OPTIONS = SECTION_STATES.map(({ value, label }) => ({ value, label: label() }))

function SectionRow({ row, otherRegions, onPatch, onMove }) {
  const name = nameOf(row.section_key)
  return (
    <li className="flex items-center gap-1 px-2 py-1.5 text-sm">
      <span className={cx('min-w-0 flex-1 truncate', sectionState(row) === 'off' ? 'text-fg-subtle' : 'font-medium text-fg')}>{name}</span>
      <Select
        size="sm"
        aria-label={m.admin_cv_section_state_named({ name })}
        className="w-[6.5rem]"
        disabled={IDENTITY.includes(row.section_key)}
        value={sectionState(row)}
        options={STATE_OPTIONS}
        onChange={(state) => onPatch(sectionFlags(state))}
      />
      {otherRegions.length > 0 && (
        <Menu
          trigger={<IconButton size="sm" label={m.admin_cv_section_move_region_named({ name })}><ArrowLeftRightIcon aria-hidden /></IconButton>}
          items={otherRegions.map((id) => ({
            key: id,
            label: m.admin_cv_section_move_to({ region: getRegionLabel(id).toLowerCase() }),
            onSelect: () => onPatch({ region_key: id }),
          }))}
        />
      )}
      <IconButton size="sm" label={m.admin_cv_move_up_named({ name })} onClick={() => onMove(-1)}><ArrowUpIcon aria-hidden /></IconButton>
      <IconButton size="sm" label={m.admin_cv_move_down_named({ name })} onClick={() => onMove(1)}><ArrowDownIcon aria-hidden /></IconButton>
    </li>
  )
}

// Mục nào nằm ở vùng nào, thứ tự, bắt buộc/bật sẵn/ẩn sẵn và độ rộng cột. Mẫu mới
// đã được xếp sẵn hợp lý nên phần này thu gọn mặc định. Mỗi thay đổi lưu ngay.
export default function SectionsCard({ version, onSave }) {
  const contract = getRendererContract(version.renderer_key)
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState(version.sections)
  const pair = resizablePair(contract)
  const widths = Object.fromEntries(version.default_layout_json.regions.map((region) => [region.id, region.width_percent]))
  const regionIds = contract.regions.map((region) => region.id)
  const update = (next) => {
    setRows(next)
    onSave({ sections: next })
  }
  const patch = (key, change) => update(rows.map((row) => (row.section_key === key ? { ...row, ...change } : row)))
  const move = (key, direction) => {
    const index = rows.findIndex((row) => row.section_key === key)
    let target = index + direction
    while (rows[target] && rows[target].region_key !== rows[index].region_key) target += direction
    if (!rows[target]) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    update(next)
  }
  const unused = Object.values(SECTION_REGISTRY).filter((definition) => definition.key !== 'custom'
    && !rows.some((row) => row.section_key === definition.key)
    && (definition.key !== 'avatar' || contract.avatar))

  return (
    <Panel
      title={m.admin_cv_sections()}
      description={m.admin_cv_sections_hint()}
      flush={!open}
      actions={(
        <Button size="sm" variant="ghost" aria-expanded={open} iconRight={open ? <ChevronUpIcon aria-hidden /> : <ChevronDownIcon aria-hidden />} onClick={() => setOpen(!open)}>
          {open ? m.admin_cv_collapse() : m.admin_cv_customize()}
        </Button>
      )}
    >
      {open && (
        <div className="grid gap-4">
          {pair && (
            <Field label={m.admin_cv_column_width({ region: getRegionLabel(pair[0].id).toLowerCase(), value: widths[pair[0].id] })}>
              <Slider
                min={contract.resize.min}
                max={contract.resize.max}
                defaultValue={widths[pair[0].id]}
                formatValue={(value) => `${value}%`}
                onChangeComplete={(value) => onSave({ widths: { [pair[0].id]: value, [pair[1].id]: 100 - value } })}
              />
            </Field>
          )}
          {regionIds.map((regionId) => {
            const regionRows = rows.filter((row) => row.region_key === regionId)
            return (
              <section key={regionId}>
                {regionIds.length > 1 && <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-fg-muted">{getRegionLabel(regionId)}</h3>}
                <ul className="divide-y divide-line rounded-lg border border-line">
                  {regionRows.map((row) => (
                    <SectionRow
                      key={row.section_key}
                      row={row}
                      otherRegions={regionIds.filter((id) => id !== regionId)}
                      onPatch={(change) => patch(row.section_key, change)}
                      onMove={(direction) => move(row.section_key, direction)}
                    />
                  ))}
                  {!regionRows.length && <li className="px-2 py-2 text-xs text-fg-subtle">{m.admin_cv_region_empty()}</li>}
                </ul>
              </section>
            )
          })}
          {unused.length > 0 && (
            <Select
              aria-label={m.admin_cv_add_section()}
              placeholder={m.admin_cv_add_section_placeholder()}
              value={null}
              onChange={(key) => update([...rows, { section_key: key, region_key: regionIds.at(-1), ...sectionFlags('on') }])}
              options={unused.map((definition) => ({ value: definition.key, label: nameOf(definition.key) }))}
            />
          )}
        </div>
      )}
    </Panel>
  )
}
