import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormProvider, useWatch } from 'react-hook-form'
import {
  CAMPAIGN_BUDGET_SOURCE_OPTIONS,
  campaignKeys,
  createCampaign,
  updateCampaign,
} from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Button, Checkbox, DatePicker, FormField, Input, NumberField, Segmented, Select, Textarea } from '@/shared/ui/core'
import { campaignInfoPayload, campaignInfoValues, campaignRunDays } from '../lib/campaign-info'

const FIELDS = Object.keys(campaignInfoValues({}))

function Section({ title, optional, hint, children }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-5">
      <div>
        <h3 className="text-[15px] font-semibold text-fg">
          {title}
          {optional && <span className="ml-1.5 text-xs font-normal text-fg-subtle">{m.employer_campaign_info_optional()}</span>}
        </h3>
        {hint && <p className="mt-1 text-[13px] text-fg-muted">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Timeline({ startLocked }) {
  const [continuous, start, end] = useWatch({ name: ['is_continuous', 'start_date', 'target_date'] })
  const runDays = campaignRunDays({ is_continuous: continuous, start_date: start, target_date: end })
  return (
    <Section title={m.employer_campaign_info_timeline()} hint={continuous ? m.employer_campaign_info_continuous_hint() : m.employer_campaign_info_end_date_hint()}>
      <FormField name="is_continuous" rules={{ deps: ['target_date'] }}>
        {({ value, onChange }) => (
          <Segmented
            aria-label={m.employer_campaign_info_timeline()}
            value={Boolean(value)}
            onChange={onChange}
            className="self-start"
            options={[
              { value: false, label: m.employer_campaign_info_has_end_date() },
              { value: true, label: m.employer_campaign_info_continuous() },
            ]}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          name="start_date"
          rules={{ deps: ['target_date'] }}
          label={m.employer_campaign_info_start_date()}
          description={startLocked ? m.employer_campaign_info_start_locked() : m.employer_campaign_info_start_empty_hint()}
        >
          <DatePicker disabled={startLocked} allowClear placeholder={m.employer_campaign_info_pick_date()} />
        </FormField>
        <FormField
          name="target_date"
          label={m.employer_campaign_info_end_date()}
          description={runDays > 0 ? m.employer_campaign_info_run_days({ count: runDays }) : undefined}
          required={!continuous}
          rules={{
            validate: (value, all) => {
              if (all.is_continuous) return true
              if (!value) return m.employer_campaign_info_end_date_required()
              return !all.start_date || value >= all.start_date || m.employer_campaign_info_end_after_start()
            },
          }}
        >
          <DatePicker disabled={continuous} min={start || undefined} placeholder={m.employer_campaign_info_pick_date()} />
        </FormField>
      </div>
    </Section>
  )
}

/**
 * Thông tin đợt tuyển (thời gian, ngân sách, trang tuyển dụng, ghi chú): hộp thoại tạo chiến dịch và
 * Sheet sửa trong workspace. Chưa có `public_id` thì lưu là tạo chiến dịch nháp. Vị trí, cấp
 * bậc và số người cần tuyển thuộc từng tin. `renderActions({ pending })` vẽ hàng nút cuối form
 * (nút gửi là `type="submit"`). `essentials`: chỉ tên và thời gian (hộp thoại tạo nhanh); ngân sách,
 * trang tuyển dụng và ghi chú bổ sung sau ở trang chiến dịch.
 */
export default function CampaignInfoForm({ campaign, onSaved, renderActions, essentials = false }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: campaignInfoValues(campaign) })
  useUnsavedChanges(form.formState.isDirty)
  const isNew = !campaign.public_id
  const startLocked = !isNew && !['draft', 'scheduled'].includes(campaign.status)
  const mutation = useMutation({
    mutationFn: (payload) => (isNew ? createCampaign(payload) : updateCampaign(campaign.public_id, payload)),
    onSuccess: (updated, payload) => {
      queryClient.setQueryData(campaignKeys.detail(updated.public_id), (current) => ({ ...current, ...updated }))
      queryClient.invalidateQueries({ queryKey: campaignKeys.all })
      form.reset(campaignInfoValues({ ...payload, ...updated }))
      toast.success(isNew ? m.employer_campaign_info_created() : m.employer_campaign_info_saved())
      onSaved?.(updated)
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: FIELDS }).length) {
        toast.error(getApiErrorMessage(error, m.employer_campaign_info_save_error()))
      }
    },
  })

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-5" onSubmit={form.handleSubmit((values) => mutation.mutate(campaignInfoPayload(values)))}>
        <FormField
          name="name"
          label={m.employer_campaign_info_name()}
          rules={{ validate: (value) => Boolean(value.trim()) || m.employer_campaign_info_name_required() }}
          required
        >
          <Input maxLength={255} autoFocus={isNew} placeholder={m.employer_campaign_info_name_placeholder()} />
        </FormField>

        <Timeline startLocked={startLocked} />

        {!essentials && (
          <>
            <Section title={m.employer_campaign_info_budget()} optional>
              <div className="grid gap-4 sm:grid-cols-[2fr_2fr_1.4fr]">
                <FormField name="budget_min" label={m.employer_campaign_info_budget_min()} rules={{ deps: ['budget_max'] }}>
                  <NumberField min={0} step={1_000_000} suffix={m.employer_campaign_currency_suffix()} />
                </FormField>
                <FormField
                  name="budget_max"
                  label={m.employer_campaign_info_budget_max()}
                  rules={{
                    validate: (value, all) => value == null || all.budget_min == null || value >= all.budget_min
                      || m.employer_campaign_info_budget_max_invalid(),
                  }}
                >
                  <NumberField min={0} step={1_000_000} suffix={m.employer_campaign_currency_suffix()} />
                </FormField>
                <FormField name="budget_source" label={m.employer_campaign_info_budget_source()}>
                  <Select options={CAMPAIGN_BUDGET_SOURCE_OPTIONS} />
                </FormField>
              </div>
            </Section>

            <Section title={m.employer_campaign_info_landing()} hint={m.employer_campaign_info_landing_hint()}>
              <FormField name="landing_enabled" valueProp="checked">
                <Checkbox>{m.employer_campaign_info_landing_enabled()}</Checkbox>
              </FormField>
              <FormField name="landing_intro" label={m.employer_campaign_info_landing_intro()}>
                <Textarea rows={3} maxLength={1500} showCount placeholder={m.employer_campaign_info_landing_intro_placeholder()} />
              </FormField>
            </Section>

            <FormField name="description" label={m.employer_campaign_info_notes()} className="border-t border-line pt-5">
              <Textarea rows={3} maxLength={2000} showCount placeholder={m.employer_campaign_info_notes_placeholder()} />
            </FormField>
          </>
        )}

        {renderActions
          ? renderActions({ pending: mutation.isPending })
          : <Button type="submit" variant="primary" loading={mutation.isPending} className="self-end">{m.employer_campaign_info_submit()}</Button>}
      </form>
    </FormProvider>
  )
}
