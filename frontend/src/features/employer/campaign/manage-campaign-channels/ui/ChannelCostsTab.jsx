import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import {
  addCampaignChannelCost,
  campaignKeys,
  deleteCampaignChannelCost,
  getCampaignChannelCosts,
} from '@/entities/campaign/campaign'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { formatDate, formatMoney } from '@/shared/lib/format'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import HelpTip from '@/shared/ui/HelpTip'
import { Button, DatePicker, EmptyState, FormField, IconButton, Input, NumberField, QueryState, SkeletonText, toDateKey } from '@/shared/ui/core'
import { formatPercent } from '../lib/channel-kinds'
import { CHANNEL_METRIC_HELP as HELP } from '../lib/metric-help'
import { useRefreshChannels } from '../model/use-campaign-channels'

const KINDS = [
  () => m.employer_campaign_costs_kind_ads(),
  () => m.employer_campaign_costs_kind_flyers(),
  () => m.employer_campaign_costs_kind_posting_fee(),
  () => m.employer_campaign_costs_kind_poster(),
]
const AMOUNTS = [500_000, 1_000_000, 2_000_000, 5_000_000]
const CHIP = 'rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs text-fg-muted transition-colors hover:border-brand hover:text-brand-strong focus-visible:outline-2 focus-visible:outline-brand'

function QuickPicks({ label, items, onPick }) {
  return (
    <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item.label} type="button" className={CHIP} onClick={() => onPick(item.value)}>{item.label}</button>
      ))}
    </div>
  )
}

const todayKey = () => toDateKey(new Date())

function CostForm({ campaign, channel, onAdded }) {
  const [today] = useState(todayKey)
  const form = useAppForm({ defaultValues: { note: '', amount: null, incurred_on: today } })
  const add = useMutation({
    mutationFn: (values) => addCampaignChannelCost(campaign.public_id, channel.public_id, { ...values, note: values.note.trim() }),
    onSuccess: (_, values) => {
      message.success(m.employer_campaign_costs_recorded({ amount: formatMoney(values.amount) }))
      form.reset({ note: '', amount: null, incurred_on: todayKey() })
      onAdded()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: ['note', 'amount', 'incurred_on'] }).length) {
        message.error(getApiErrorMessage(error, m.employer_campaign_costs_add_error()))
      }
    },
  })
  const pick = (name) => (value) => form.setValue(name, value, { shouldDirty: true, shouldValidate: form.formState.isSubmitted })

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-4 rounded-xl bg-subtle p-4" onSubmit={form.handleSubmit((values) => add.mutate(values))}>
        <h4 className="text-sm font-semibold text-fg">{m.employer_campaign_costs_form_title()}</h4>
        <FormField name="note" label={m.employer_campaign_costs_note_label()}>
          <Input maxLength={255} placeholder={m.employer_campaign_costs_note_placeholder()} />
        </FormField>
        <QuickPicks label={m.employer_campaign_costs_quick_kind_aria()} items={KINDS.map((kind) => ({ label: kind(), value: kind() }))} onPick={pick('note')} />
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
          <FormField name="amount" label={m.employer_campaign_costs_amount()} rules={{ required: m.employer_campaign_costs_amount_required() }}>
            <NumberField min={1000} step={100_000} suffix={m.employer_campaign_currency_suffix()} placeholder="1.000.000" />
          </FormField>
          <FormField name="incurred_on" label={m.employer_campaign_costs_date()} rules={{ required: m.employer_campaign_costs_date_required() }}>
            <DatePicker max={today} />
          </FormField>
        </div>
        <QuickPicks label={m.employer_campaign_costs_quick_amount_aria()} items={AMOUNTS.map((amount) => ({ label: formatMoney(amount), value: amount }))} onPick={pick('amount')} />
        <Button type="submit" variant="primary" loading={add.isPending} className="self-start max-sm:self-stretch">{m.employer_campaign_costs_submit()}</Button>
      </form>
    </FormProvider>
  )
}

/** Sổ chi phí của kênh: tiền NTD đã trả để quảng bá qua kênh. ProCV chỉ ghi lại để tính hiệu quả. */
export default function ChannelCostsTab({ campaign, channel, editable }) {
  const queryClient = useQueryClient()
  const refreshChannels = useRefreshChannels(campaign.public_id)
  const key = campaignKeys.channelCosts(campaign.public_id, channel.public_id)
  const costsQuery = useQuery({ queryKey: key, queryFn: () => getCampaignChannelCosts(campaign.public_id, channel.public_id) })
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: key })
    refreshChannels()
  }
  const remove = useMutation({
    mutationFn: (costId) => deleteCampaignChannelCost(campaign.public_id, channel.public_id, costId),
    onSuccess: refresh,
    onError: (error) => message.error(getApiErrorMessage(error, m.employer_campaign_costs_delete_error())),
  })
  const spent = Number(channel.cost || 0)
  const summary = [
    { key: 'spent', label: m.employer_campaign_costs_spent(), value: formatMoney(spent) },
    {
      key: 'per-application',
      label: <>{m.employer_campaign_costs_per_application()}<HelpTip label={m.employer_campaign_costs_per_application_help_label()}>{HELP.costPerApplication}</HelpTip></>,
      value: channel.applications ? formatMoney(Math.round(spent / channel.applications)) : m.employer_campaign_costs_no_applications(),
    },
    {
      key: 'budget-share',
      label: <>{m.employer_campaign_costs_budget_share()}<HelpTip label={m.employer_campaign_costs_budget_share_help_label()}>{HELP.budgetShare}</HelpTip></>,
      value: campaign.budget_max ? formatPercent((spent * 100) / campaign.budget_max) : m.employer_campaign_costs_no_budget(),
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[13px] text-fg-muted">{m.employer_campaign_costs_note()}</p>
      <dl className="grid overflow-hidden rounded-xl border border-line sm:grid-cols-3">
        {summary.map((item) => (
          <div key={item.key} className="border-line px-4 py-3 not-last:border-b sm:not-last:border-r sm:not-last:border-b-0">
            <dt className="text-xs text-fg-muted">{item.label}</dt>
            <dd className="mt-0.5 text-base font-semibold text-fg">{item.value}</dd>
          </div>
        ))}
      </dl>

      {editable && <CostForm campaign={campaign} channel={channel} onAdded={refresh} />}

      <section aria-labelledby={`costs-${channel.public_id}`} className="flex flex-col gap-2">
        <h4 id={`costs-${channel.public_id}`} className="text-sm font-semibold text-fg">{m.employer_campaign_costs_list_title()}</h4>
        <QueryState
          query={costsQuery}
          skeleton={<SkeletonText lines={2} />}
          empty={<EmptyState compact title={m.employer_campaign_costs_empty()} />}
        >
          {(costs) => (
            <ul className="divide-y divide-line">
              {costs.map((cost) => (
                <li key={cost.id} className="flex items-center gap-3 py-2.5">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <strong className="text-sm font-semibold text-fg">{formatMoney(cost.amount)}</strong>
                    <span className="truncate text-xs text-fg-muted">{cost.note || m.employer_campaign_costs_no_note()}</span>
                  </div>
                  <time dateTime={cost.incurred_on} className="text-xs text-fg-muted">{formatDate(cost.incurred_on)}</time>
                  {editable && (
                    <IconButton
                      size="sm"
                      danger
                      label={m.employer_campaign_costs_delete_aria({ amount: formatMoney(cost.amount) })}
                      disabled={remove.isPending && remove.variables === cost.id}
                      onClick={() => remove.mutate(cost.id)}
                    >
                      <Trash2 aria-hidden />
                    </IconButton>
                  )}
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      </section>
    </div>
  )
}
