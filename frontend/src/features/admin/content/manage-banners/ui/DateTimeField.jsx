import { DatePicker, TimeField } from '@/shared/ui/core'

export default function DateTimeField({ value, onChange, defaultTime = '00:00', timeLabel, name }) {
  const date = value ? value.slice(0, 10) : ''
  const time = value ? value.slice(11, 16) : ''
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-2">
      <DatePicker allowClear value={date} onChange={(next) => onChange(next ? `${next}T${time || defaultTime}` : '')} />
      <TimeField
        id={`${name}-time`}
        aria-label={timeLabel}
        disabled={!date}
        value={time}
        onChange={(next) => onChange(`${date}T${next || defaultTime}`)}
      />
    </div>
  )
}
