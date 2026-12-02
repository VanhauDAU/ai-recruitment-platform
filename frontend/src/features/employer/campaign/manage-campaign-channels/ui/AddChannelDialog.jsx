import { useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { EMPLOYER_INTEGRATIONS_URL } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Dialog, FormField, Input, RadioGroup, SkeletonText, TextLink } from '@/shared/ui/core'
import { isLabelTaken, suggestChannelLabel, takenChannelLabels } from '../lib/channel-kinds'
import { useCampaignChannels, useChannelMutations } from '../model/use-campaign-channels'
import { useChannelKinds } from '../model/use-channel-kinds'
import { KindHint, KindTitle } from './KindLabel'

const MANUAL_GRID = '[grid-template-columns:repeat(auto-fill,minmax(min(180px,100%),1fr))]'

function KindGroup({ id, title, description, items, value, onChange, className }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <header>
        <h3 id={id} className="text-sm font-semibold text-fg">{title}</h3>
        <p className="text-xs text-fg-muted">{description}</p>
      </header>
      <RadioGroup
        variant="card"
        aria-labelledby={id}
        value={value}
        onChange={onChange}
        className={className}
        options={items.map((item) => ({
          value: item.kind,
          label: <KindTitle kind={item.kind} label={item.label} />,
          description: <KindHint item={item} />,
        }))}
      />
    </section>
  )
}

/** Hộp thêm kênh: chọn loại (ProCV tự đăng / bạn tự đăng) và đặt tên phân biệt. */
export default function AddChannelDialog({ campaign, open, onClose, onCreated }) {
  const [suggested, setSuggested] = useState('')
  const channelsQuery = useCampaignChannels(open ? campaign.public_id : null)
  const kinds = useChannelKinds({ enabled: open })
  const { create } = useChannelMutations(campaign.public_id)
  const form = useAppForm({ defaultValues: { kind: '', label: '' } })
  const taken = takenChannelLabels(channelsQuery.data)
  const picked = kinds.auto.find((item) => item.kind === form.watch('kind'))
  const close = () => {
    form.reset()
    setSuggested('')
    onClose()
  }
  // Đổi loại thì gợi ý lại tên, trừ khi người dùng đã tự sửa tên.
  const pickKind = (kind, onChange) => {
    onChange(kind)
    const label = form.getValues('label')
    if (label && label !== suggested) return
    const next = suggestChannelLabel(kind, taken)
    setSuggested(next)
    form.setValue('label', next, { shouldValidate: form.formState.isSubmitted })
  }
  const submit = form.handleSubmit((values) => create.mutate({ ...values, label: values.label.trim() }, {
    onSuccess: (channel) => {
      message.success(m.employer_campaign_add_channel_success())
      onCreated?.(channel)
      close()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: ['kind', 'label'] }).length) {
        message.error(getApiErrorMessage(error, m.employer_campaign_add_channel_error()))
      }
    },
  }))

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      dismissible={!create.isPending}
      title={m.employer_campaign_add_channel_title()}
      footer={(
        <>
          <Button disabled={create.isPending} onClick={close}>{m.employer_campaign_cancel()}</Button>
          <Button variant="primary" loading={create.isPending} onClick={submit}>{m.employer_campaign_health_action_add_channel()}</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form noValidate className="flex flex-col gap-5" onSubmit={submit}>
          {kinds.loading ? <SkeletonText lines={6} /> : (
            <FormField name="kind" rules={{ required: m.employer_campaign_add_channel_kind_required() }}>
              {({ value, onChange }) => (
                <div className="flex flex-col gap-5" role="group" aria-label={m.employer_campaign_add_channel_kind_aria()}>
                  {kinds.auto.length > 0 && (
                    <KindGroup
                      id="channel-kind-auto"
                      title={m.employer_campaign_add_channel_auto_title()}
                      description={m.employer_campaign_add_channel_auto_desc()}
                      items={kinds.auto}
                      value={value}
                      onChange={(kind) => pickKind(kind, onChange)}
                    />
                  )}
                  {picked && !picked.account && (
                    <Alert tone="warning" title={m.employer_campaign_add_channel_connect_hint({ network: picked.network.label })}>
                      <TextLink to={EMPLOYER_INTEGRATIONS_URL}>{m.employer_campaign_add_channel_connect_link()}</TextLink>
                    </Alert>
                  )}
                  <KindGroup
                    id="channel-kind-manual"
                    title={m.employer_campaign_add_channel_manual_title()}
                    description={m.employer_campaign_add_channel_manual_desc()}
                    items={kinds.manual}
                    value={value}
                    onChange={(kind) => pickKind(kind, onChange)}
                    className={MANUAL_GRID}
                  />
                </div>
              )}
            </FormField>
          )}
          <FormField
            name="label"
            label={m.employer_campaign_add_channel_label()}
            description={m.employer_campaign_add_channel_label_extra()}
            required
            rules={{
              validate: (value) => {
                if (!value.trim()) return m.employer_campaign_add_channel_label_required()
                return !isLabelTaken(value, taken) || m.employer_campaign_add_channel_label_taken()
              },
            }}
          >
            <Input maxLength={120} />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}
