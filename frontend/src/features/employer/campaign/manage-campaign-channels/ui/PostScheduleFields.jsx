import { useState } from 'react'
import { useController, useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { formatDateTime } from '@/shared/lib/date-time'
import { CheckboxGroup, DatePicker, FormField, Segmented, Select, TimeField, toDateKey } from '@/shared/ui/core'
import { plannedTimes, REPEAT_DAYS, schedulePresets } from '../lib/post-schedule'
import PostImagePicker from './PostImagePicker'

const CHIP = 'rounded-full border px-2.5 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-brand'

function TimePresets() {
  const { setValue } = useFormContext()
  const [date, time] = useWatch({ name: ['scheduled_date', 'scheduled_time'] })
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={m.employer_campaign_fb_quick_times_aria()}>
      {schedulePresets().map((preset) => {
        const active = preset.date === date && preset.time === time
        return (
          <button
            key={preset.label}
            type="button"
            aria-pressed={active}
            className={`${CHIP} ${active ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line text-fg-muted hover:border-brand'}`}
            onClick={() => {
              setValue('scheduled_date', preset.date, { shouldValidate: true })
              setValue('scheduled_time', preset.time, { shouldValidate: true })
            }}
          >
            {preset.label}
          </button>
        )
      })}
    </div>
  )
}

// Ô tích trong Field nhóm nhận id/tên của Field (lỗi core), nên nhóm nhắc lại tự vẽ nhãn và lỗi.
function RepeatField() {
  const { field, fieldState } = useController({
    name: 'repeats',
    rules: { validate: (repeats) => repeats.length > 0 || m.employer_campaign_fb_repeat_required() },
  })
  return (
    <div role="group" aria-labelledby="post-repeat-label" className="flex flex-col gap-1.5">
      <p id="post-repeat-label" className="text-sm font-medium text-fg">{m.employer_campaign_fb_repeat_after()}</p>
      <CheckboxGroup
        direction="row"
        value={field.value}
        onChange={field.onChange}
        options={REPEAT_DAYS.map((days) => ({ value: days, label: m.employer_campaign_fb_days({ count: days }) }))}
      />
      {fieldState.error
        ? <p role="alert" className="text-xs text-danger">{fieldState.error.message}</p>
        : <p className="text-xs text-fg-subtle">{m.employer_campaign_fb_repeat_extra()}</p>}
    </div>
  )
}

/** Phần riêng của kênh tự đăng: tài khoản, ảnh, đăng ngay / hẹn giờ / đăng nhiều lần. */
export default function PostScheduleFields({ campaign, channel, network, connections }) {
  const values = useWatch()
  const [today] = useState(() => toDateKey(new Date()))
  const series = values.timing === 'series'
  const required = network.capabilities.requires_image
  return (
    <>
      <FormField name="connection" label={network.label} rules={{ required: m.employer_campaign_fb_pick_page({ network: network.label }) }}>
        <Select
          options={connections.map((item) => ({
            value: item.public_id,
            label: item.simulated ? m.employer_campaign_fb_simulated({ name: item.account_name }) : item.account_name,
          }))}
        />
      </FormField>
      <FormField
        name="images"
        label={m.employer_campaign_fb_images()}
        required={required}
        rules={{ validate: (images) => !required || images.length > 0 || m.employer_campaign_images_required({ network: network.platform }) }}
      >
        {({ value, onChange }) => (
          <PostImagePicker campaignId={campaign.public_id} channelId={channel.public_id} max={network.capabilities.max_images} value={value} onChange={onChange} />
        )}
      </FormField>
      <FormField name="timing">
        {({ value, onChange }) => (
          <Segmented
            block
            aria-label={m.employer_campaign_fb_timing()}
            value={value}
            onChange={onChange}
            options={[
              { value: 'now', label: m.employer_campaign_fb_post_now() },
              { value: 'later', label: m.employer_campaign_fb_timing_later() },
              { value: 'series', label: m.employer_campaign_fb_timing_series() },
            ]}
          />
        )}
      </FormField>
      {values.timing !== 'now' && (
        <div className="flex flex-col gap-3">
          <TimePresets />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField
              name="scheduled_date"
              label={series ? m.employer_campaign_fb_first_time() : m.employer_campaign_fb_post_time()}
              rules={{ required: m.employer_campaign_fb_post_time_required() }}
            >
              <DatePicker min={today} />
            </FormField>
            <FormField name="scheduled_time" label={m.employer_campaign_fb_time()} rules={{ required: m.employer_campaign_fb_post_time_required() }}>
              <TimeField />
            </FormField>
          </div>
        </div>
      )}
      {series && (
        <>
          <RepeatField />
          <ol className="list-decimal pl-5 text-[13px] leading-6 text-fg" aria-label={m.employer_campaign_fb_plan_aria()}>
            {plannedTimes(values).map((time, index) => (
              <li key={index}>{time ? formatDateTime(time) : m.employer_campaign_fb_right_now()}</li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}
