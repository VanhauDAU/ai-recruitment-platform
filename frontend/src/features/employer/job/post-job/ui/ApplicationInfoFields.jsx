import { PlusIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { m } from '@/shared/config/i18n'
import { addDays, localDayKey, startOfDay } from '@/shared/lib/date-time'
import { formatDate } from '@/shared/lib/format'
import { Button, Combobox, DatePicker, Dialog, Field, FormField, Input, NumberField, parseDateKey } from '@/shared/ui/core'

const FALLBACK_MAX_DEADLINE_DAYS = 90
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^[+\d][\d\s().-]{7,29}$/

function QuickCampaignDialog({ open, creating, onClose, onCreate }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  function submit(event) {
    event.preventDefault()
    event.stopPropagation()
    if (!name.trim()) {
      setError(m.employer_job_form_campaign_name_required())
      return
    }
    onCreate(name.trim()).then(() => {
      setName('')
      setError('')
    }, () => {})
  }
  return (
    <Dialog
      open={open}
      onClose={onClose}
      dismissible={!creating}
      title={m.employer_job_form_quick_campaign_title()}
      footer={(
        <>
          <Button onClick={onClose} disabled={creating}>{m.employer_job_form_cancel()}</Button>
          <Button type="submit" form="quick-campaign-form" variant="primary" loading={creating}>{m.employer_job_form_quick_campaign_ok()}</Button>
        </>
      )}
    >
      <form id="quick-campaign-form" noValidate onSubmit={submit}>
        <Field label={m.employer_job_form_campaign_name()} required error={error}>
          <Input
            maxLength={255}
            value={name}
            placeholder={m.employer_job_form_campaign_name_placeholder()}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  )
}

/** Chiến dịch còn nháp/hẹn giờ: đăng tin sẽ cho chiến dịch chạy từ hôm nay. */
const STARTS_ON_PUBLISH = new Set(['draft', 'scheduled'])

export default function ApplicationInfoFields({
  campaigns,
  creatingCampaign,
  maxDeadlineDays = FALLBACK_MAX_DEADLINE_DAYS,
  onCreateCampaign,
}) {
  const { getValues, setValue, trigger } = useFormContext()
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const maxDays = Number.isInteger(maxDeadlineDays) && maxDeadlineDays > 0 ? maxDeadlineDays : FALLBACK_MAX_DEADLINE_DAYS
  const [openedAt] = useState(() => new Date())
  const today = localDayKey(startOfDay(openedAt))
  const policyLatest = localDayKey(addDays(openedAt, maxDays))
  const campaignId = useWatch({ name: 'campaign' })
  const selectedCampaign = campaigns.find((item) => item.public_id === campaignId)
  const campaignEnd = selectedCampaign && !selectedCampaign.is_continuous ? selectedCampaign.target_date : null
  const capped = Boolean(campaignEnd && campaignEnd < policyLatest)
  const latest = capped ? campaignEnd : policyLatest

  useEffect(() => {
    if (getValues('deadline')) trigger('deadline')
  }, [campaignEnd, getValues, trigger])

  async function createCampaign(name) {
    const campaign = await onCreateCampaign(name)
    setValue('campaign', campaign.public_id, { shouldDirty: true })
    setQuickCreateOpen(false)
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          name="deadline"
          label={m.employer_job_form_deadline()}
          description={capped
            ? m.employer_job_form_deadline_campaign_extra({ date: formatDate(parseDateKey(campaignEnd)) })
            : m.employer_job_form_deadline_extra({ date: formatDate(parseDateKey(latest)), days: maxDays })}
          rules={{
            required: m.employer_job_form_deadline_required(),
            validate: (value) => {
              if (!value) return true
              if (value < today) return m.employer_job_form_deadline_past()
              if (campaignEnd && value > campaignEnd) return m.employer_job_form_deadline_after_campaign({ date: formatDate(parseDateKey(campaignEnd)) })
              if (value > policyLatest) return m.employer_job_form_deadline_too_far({ days: maxDays })
              return true
            },
          }}
        >
          <DatePicker min={today} max={latest} placeholder={m.employer_job_form_deadline_placeholder()} />
        </FormField>
        <FormField
          name="number_of_vacancies"
          label={m.employer_job_form_vacancies()}
          rules={{ required: m.employer_job_form_vacancies_error(), min: { value: 1, message: m.employer_job_form_vacancies_error() } }}
        >
          <NumberField inputMode="numeric" min={1} placeholder={m.employer_job_form_vacancies_placeholder()} />
        </FormField>
      </div>
      <div className="flex flex-col gap-1.5">
        <FormField
          name="campaign"
          label={m.employer_job_form_campaign()}
          description={STARTS_ON_PUBLISH.has(selectedCampaign?.status) ? m.employer_job_form_campaign_starts_on_publish() : undefined}
          optional
        >
          <Combobox options={campaigns.map((item) => ({ value: item.public_id, label: item.name }))} placeholder={m.employer_job_form_campaign_placeholder()} />
        </FormField>
        <Button variant="link" size="sm" className="self-start" icon={<PlusIcon aria-hidden />} onClick={() => setQuickCreateOpen(true)}>
          {m.employer_job_form_quick_campaign_link()}
        </Button>
      </div>
      <QuickCampaignDialog open={quickCreateOpen} creating={creatingCampaign} onClose={() => setQuickCreateOpen(false)} onCreate={createCampaign} />

      <Field group label={m.employer_job_form_recipient()}>
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            name="application_contact.recipient_name"
            label={m.employer_job_form_recipient_name()}
            rules={{ validate: (value) => Boolean(String(value || '').trim()) || m.employer_job_form_recipient_name_required() }}
            required
          >
            <Input autoComplete="name" maxLength={255} placeholder={m.employer_job_form_recipient_name_placeholder()} />
          </FormField>
          <FormField
            name="application_contact.phone"
            label={m.employer_job_form_phone()}
            required
            rules={{
              validate: (value) => {
                const phone = String(value || '').trim()
                if (!phone) return m.employer_job_form_phone_required()
                return PHONE.test(phone) || m.employer_job_form_phone_invalid()
              },
            }}
          >
            <Input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder={m.employer_job_form_phone_placeholder()} />
          </FormField>
          <FormField
            name="application_contact.emails"
            label={m.employer_job_form_emails()}
            className="md:col-span-2"
            required
            rules={{
              validate: (emails = []) => {
                if (!emails.length) return m.employer_job_form_emails_required()
                if (emails.length > 5) return m.employer_job_form_emails_too_many()
                return emails.every((email) => EMAIL.test(email)) || m.employer_job_form_emails_invalid()
              },
            }}
          >
            <Combobox multiple creatable options={[]} emptyText={m.employer_job_form_emails_placeholder()} placeholder={m.employer_job_form_emails_placeholder()} />
          </FormField>
        </div>
      </Field>
    </div>
  )
}
