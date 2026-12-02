import { MapPinIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useBasemap } from '@/entities/system/site-settings'
import { m } from '@/shared/config/i18n'
import { Button, Combobox, FormField, IconButton, Input } from '@/shared/ui/core'
import { sameId } from '../lib/location-ids'
import WorkplacePinModal from './WorkplacePinModal'

// Một nơi làm việc trong vùng: phường/xã + địa chỉ chi tiết + ghim tùy chọn (ADR-0029).
export default function WorkplaceRow({ areaIndex, index, wards, provinceId, loading, onRemove }) {
  const { setValue, getValues } = useFormContext()
  const base = `work_areas.${areaIndex}.workplaces.${index}`
  // Chưa cấu hình bản đồ Việt Nam thì không ghim được: tọa độ lấy từ địa chỉ/tâm phường.
  const canPin = Boolean(useBasemap())
  const [pinOpen, setPinOpen] = useState(false)
  const workplace = useWatch({ name: base }) || {}
  // "Tất cả" (cả tỉnh) không có điểm trên bản đồ: chỉ ghim cho phường/xã cụ thể.
  const ward = workplace.location && !sameId(workplace.location, provinceId)
    ? wards.find((item) => sameId(item.id, workplace.location))
    : null
  // Đổi phường hoặc địa chỉ thì ghim cũ không còn đúng: bỏ để hệ thống geocode lại.
  const clearPin = () => {
    if (getValues(`${base}.pin`)) setValue(`${base}.pin`, null, { shouldDirty: true })
  }

  return (
    <div className="grid gap-2 rounded-lg bg-subtle p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
      <FormField name={`${base}.location`} rules={{ required: m.employer_job_location_ward_required(), onChange: clearPin }}>
        <Combobox
          aria-label={m.employer_job_location_ward_aria({ index: index + 1, area: areaIndex + 1 })}
          loading={loading}
          placeholder={m.employer_job_location_choose_ward()}
          options={wards.map((item) => ({ value: item.id, label: item.name }))}
        />
      </FormField>
      <FormField name={`${base}.address_detail`} rules={{ onChange: clearPin }}>
        <Input
          aria-label={m.employer_job_location_address_aria({ index: index + 1, area: areaIndex + 1 })}
          placeholder={m.employer_job_location_address_placeholder()}
        />
      </FormField>
      <IconButton className="justify-self-end" label={m.employer_job_location_remove_ward_aria({ index: index + 1, area: areaIndex + 1 })} onClick={onRemove}>
        <XIcon aria-hidden />
      </IconButton>
      {ward && canPin && (
        <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
          <Button size="sm" variant={workplace.pin ? 'secondary' : 'ghost'} icon={<MapPinIcon aria-hidden />} onClick={() => setPinOpen(true)}>
            {workplace.pin ? m.employer_job_location_pin_set() : m.employer_job_location_pin_add()}
          </Button>
          {!workplace.pin && <span className="text-xs text-fg-muted">{m.employer_job_location_pin_hint()}</span>}
          <WorkplacePinModal
            open={pinOpen}
            pin={workplace.pin}
            address={workplace.address_detail?.trim()}
            ward={ward}
            onClose={() => setPinOpen(false)}
            onSave={(pin) => {
              setValue(`${base}.pin`, pin, { shouldDirty: true })
              setPinOpen(false)
            }}
          />
        </div>
      )}
    </div>
  )
}
