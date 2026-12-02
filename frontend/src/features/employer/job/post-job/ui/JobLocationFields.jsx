import { useQuery } from '@tanstack/react-query'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { getWards } from '@/entities/system/location'
import { m } from '@/shared/config/i18n'
import { matchesQuery } from '@/shared/lib/text'
import { Button, Checkbox, Combobox, FormField, IconButton, Popover, PopoverClose, SearchInput } from '@/shared/ui/core'
import { sameId } from '../lib/location-ids'
import WorkplaceRow from './WorkplaceRow'

const includesId = (ids, id) => ids.some((item) => sameId(item, id))
const uniqueIds = (ids) => ids.filter((id, index) => ids.findIndex((item) => sameId(item, id)) === index)

/** Chọn nhiều phường/xã một lần; "Tất cả" (cả tỉnh) loại trừ các phường lẻ. */
function WardPicker({ wards, loading, allWardId, onApply }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [draftIds, setDraftIds] = useState([])
  const visible = useMemo(() => wards.filter((ward) => matchesQuery(ward.name, search)), [search, wards])

  function toggle(wardId) {
    setDraftIds((current) => {
      if (sameId(wardId, allWardId)) return includesId(current, allWardId) ? [] : [allWardId]
      const withoutAll = current.filter((id) => !sameId(id, allWardId))
      return includesId(withoutAll, wardId) ? withoutAll.filter((id) => !sameId(id, wardId)) : [...withoutAll, wardId]
    })
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (next) {
          setSearch('')
          setDraftIds([])
        }
      }}
      title={m.employer_job_location_choose_ward()}
      width={360}
      trigger={<Button size="sm" icon={<PlusIcon aria-hidden />}>{m.employer_job_location_add_ward()}</Button>}
    >
      <div className="flex flex-col gap-3">
        <SearchInput size="sm" aria-label={m.employer_job_location_search_ward()} placeholder={m.employer_job_location_search_ward()} value={search} onChange={setSearch} />
        <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
          {loading && <p className="m-0 p-3 text-sm text-fg-muted">{m.employer_job_location_loading_wards()}</p>}
          {!loading && !visible.length && <p className="m-0 p-3 text-sm text-fg-muted">{m.employer_job_location_no_wards()}</p>}
          {!loading && visible.map((ward) => (
            <Checkbox key={ward.id} className="border-b border-line px-3 py-2 last:border-b-0" checked={includesId(draftIds, ward.id)} onChange={() => toggle(ward.id)}>
              {ward.name}
            </Checkbox>
          ))}
        </div>
        <div className="flex justify-end gap-2">
          <PopoverClose render={<Button size="sm" />}>{m.employer_job_form_cancel()}</PopoverClose>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              onApply(uniqueIds(draftIds))
              setOpen(false)
            }}
          >
            {m.employer_job_location_apply({ count: draftIds.length })}
          </Button>
        </div>
      </div>
    </Popover>
  )
}

function WorkArea({ index, provinces, canRemove, onRemove }) {
  const { setValue } = useFormContext()
  const base = `work_areas.${index}`
  const provinceId = useWatch({ name: `${base}.province_id` })
  const workplaces = useFieldArray({ name: `${base}.workplaces` })
  const values = useWatch({ name: `${base}.workplaces` }) || []
  const wardsQuery = useQuery({
    queryKey: ['locations', 'wards', provinceId],
    queryFn: () => getWards(provinceId),
    enabled: Boolean(provinceId),
  })
  const wards = useMemo(() => (
    provinceId ? [{ id: provinceId, name: m.employer_job_location_all() }, ...(wardsQuery.data || [])] : []
  ), [provinceId, wardsQuery.data])
  const selectedCount = values.filter((item) => item?.location).length

  return (
    <section aria-label={m.employer_job_location_area_n({ index: index + 1 })} className="flex flex-col gap-3 rounded-lg border border-line p-3 sm:p-4">
      <div className="flex items-start gap-2">
        <FormField
          name={`${base}.province_id`}
          className="min-w-0 flex-1 sm:max-w-sm"
          label={m.employer_job_location_area_n({ index: index + 1 })}
          rules={{
            required: m.employer_job_location_province_required(),
            onChange: () => workplaces.replace([{}]),
          }}
        >
          <Combobox
            aria-label={m.employer_job_location_province_aria({ index: index + 1 })}
            options={provinces.map((item) => ({ value: item.id, label: item.name }))}
            placeholder={m.employer_job_location_province_placeholder()}
          />
        </FormField>
        <IconButton danger className="mt-6" disabled={!canRemove} label={m.employer_job_location_remove_area_aria({ index: index + 1 })} onClick={onRemove}>
          <Trash2Icon aria-hidden />
        </IconButton>
      </div>
      {!provinceId ? (
        <p className="m-0 border-t border-line pt-3 text-sm text-fg-muted">{m.employer_job_location_province_first()}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {workplaces.fields.map((field, workplaceIndex) => (
            <WorkplaceRow
              key={field.id}
              areaIndex={index}
              index={workplaceIndex}
              provinceId={provinceId}
              wards={wards}
              loading={wardsQuery.isLoading}
              onRemove={() => workplaces.remove(workplaceIndex)}
            />
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <WardPicker
              wards={wards}
              loading={wardsQuery.isLoading}
              allWardId={provinceId}
              onApply={(ids) => {
                const kept = values.filter((item) => item?.location)
                workplaces.replace([...kept, ...ids.map((location) => ({ location, address_detail: '', pin: null }))])
              }}
            />
            {selectedCount > 0 && (
              <Button size="sm" variant="ghost" icon={<Trash2Icon aria-hidden />} onClick={() => setValue(`${base}.workplaces`, [], { shouldDirty: true })}>
                {m.employer_job_location_clear_all({ count: selectedCount })}
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

/** Khu vực làm việc: mỗi khu vực một tỉnh/thành và các nơi làm việc (phường/xã + địa chỉ). */
export default function JobLocationFields({ provinces }) {
  const areas = useFieldArray({ name: 'work_areas' })
  return (
    // fieldset thay cho Field: ô tìm/ô tích trong popover không được nhận id của nhóm.
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="ds-field__label mb-1.5" data-required>{m.employer_job_form_work_area()}</legend>
      <div className="flex flex-col gap-3">
        {areas.fields.map((field, index) => (
          <WorkArea
            key={field.id}
            index={index}
            provinces={provinces}
            canRemove={areas.fields.length > 1}
            onRemove={() => areas.remove(index)}
          />
        ))}
        <Button size="sm" className="self-start" icon={<PlusIcon aria-hidden />} onClick={() => areas.append({ workplaces: [{}] })}>
          {m.employer_job_location_add_area()}
        </Button>
      </div>
    </fieldset>
  )
}
