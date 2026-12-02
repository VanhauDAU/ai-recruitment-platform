import { PlusIcon, Trash2Icon } from 'lucide-react'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { jobWeekdayOptions } from '@/entities/job/job'
import { m } from '@/shared/config/i18n'
import { Button, Field, FormField, IconButton, Select, Textarea, TimeField } from '@/shared/ui/core'

/** Các khung giờ làm việc (từ thứ – đến thứ, giờ bắt đầu – kết thúc) và mô tả thêm. */
export default function JobScheduleFields() {
  const { trigger } = useFormContext()
  // `id` là khóa của backend: để field array dùng khóa riêng.
  const { fields, append, remove } = useFieldArray({ name: 'work_schedules', keyName: 'key' })
  const weekdays = jobWeekdayOptions()

  return (
    <Field group label={m.employer_job_schedule_title()} description={m.employer_job_schedule_hint()} optional>
      <div className="flex flex-col gap-3">
        {fields.map((field, index) => (
          <div key={field.key} className="grid grid-cols-2 items-start gap-3 rounded-lg border border-line p-3 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
            <FormField name={`work_schedules.${index}.weekday_from`} label={m.employer_job_schedule_from_day()} rules={{ required: m.employer_job_schedule_from_day_required() }}>
              <Select options={weekdays} />
            </FormField>
            <FormField name={`work_schedules.${index}.weekday_to`} label={m.employer_job_schedule_to_day()} rules={{ required: m.employer_job_schedule_to_day_required() }}>
              <Select options={weekdays} />
            </FormField>
            <FormField
              name={`work_schedules.${index}.start_time`}
              label={m.employer_job_schedule_start_time()}
              rules={{ required: m.employer_job_schedule_time_required(), onChange: () => trigger(`work_schedules.${index}.end_time`) }}
            >
              <TimeField />
            </FormField>
            <FormField
              name={`work_schedules.${index}.end_time`}
              label={m.employer_job_schedule_end_time()}
              rules={{
                validate: (value, values) => {
                  const start = values.work_schedules?.[index]?.start_time
                  return !start || !value || value > start || m.employer_job_schedule_end_before_start()
                },
              }}
            >
              <TimeField />
            </FormField>
            <IconButton danger className="col-span-2 justify-self-end lg:col-span-1 lg:mt-6" label={m.employer_job_schedule_remove_aria({ index: index + 1 })} onClick={() => remove(index)}>
              <Trash2Icon aria-hidden />
            </IconButton>
          </div>
        ))}
        <Button size="sm" className="self-start" icon={<PlusIcon aria-hidden />} onClick={() => append({ weekday_from: 1, weekday_to: 5, start_time: '', end_time: '', sort_order: fields.length })}>
          {m.employer_job_schedule_add()}
        </Button>
        <FormField name="work_schedule_note" label={m.employer_job_schedule_note()} optional>
          <Textarea rows={2} maxLength={500} showCount placeholder={m.employer_job_schedule_note_placeholder()} />
        </FormField>
      </div>
    </Field>
  )
}
