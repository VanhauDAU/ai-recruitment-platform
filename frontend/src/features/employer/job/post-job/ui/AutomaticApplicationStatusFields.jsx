import { MailIcon, ZapIcon } from 'lucide-react'
import { useEffect } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useApplicationRules } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { Badge, FormField, Select, Switch, Textarea } from '@/shared/ui/core'

/** Tự chuyển hồ sơ quá hạn chưa xử lý sang "Chưa phù hợp" và gửi email báo ứng viên. */
export default function AutomaticApplicationStatusFields() {
  const { getValues, resetField, trigger } = useFormContext()
  const enabled = useWatch({ name: 'auto_reject_stale_applications' })
  const rules = useApplicationRules()
  const defaultDays = rules?.auto_reject_default_days

  useEffect(() => {
    // Tin mới chưa chọn số ngày: điền mặc định admin cấu hình, không tính là "đã sửa".
    if (defaultDays && getValues('auto_reject_after_days') == null) {
      resetField('auto_reject_after_days', { defaultValue: defaultDays })
    }
  }, [defaultDays, getValues, resetField])
  const days = (value) => (value != null ? m.employer_job_auto_status_days({ count: value }) : m.employer_job_auto_status_few_days())

  return (
    <section aria-labelledby="automatic-application-status-title" className="flex flex-col gap-4 border-t border-line pt-5">
      <div className="flex gap-3">
        <ZapIcon aria-hidden className="mt-0.5 shrink-0 text-brand-strong" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="automatic-application-status-title" className="m-0 text-base font-semibold">{m.employer_job_auto_status_title()}</h3>
            <Badge tone="danger">{m.employer_job_auto_status_new()}</Badge>
          </div>
          <p className="m-0 mt-1 text-sm text-fg-muted">{m.employer_job_auto_status_intro()}</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="m-0 min-w-0 flex-1 text-sm">
          {m.employer_job_auto_status_rule_before()} <strong>{m.employer_job_auto_status_rule_status()}</strong> {m.employer_job_auto_status_rule_after()}
        </p>
        <div className="flex items-center gap-3">
          <FormField name="auto_reject_after_days">
            <Select
              className="w-full sm:w-32"
              aria-label={m.employer_job_auto_status_period_aria()}
              disabled={!enabled || !rules}
              options={rules?.auto_reject_after_day_choices || []}
            />
          </FormField>
          <FormField name="auto_reject_stale_applications" valueProp="checked" rules={{ onChange: () => trigger('auto_rejection_email_body') }}>
            <Switch aria-label={m.employer_job_auto_status_switch_aria()} />
          </FormField>
        </div>
      </div>
      <p className="m-0 text-sm text-fg-muted">{m.employer_job_auto_status_reminder({ days: days(rules?.auto_rejection_warning_days) })}</p>
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <h4 className="m-0 text-sm font-semibold">{m.employer_job_auto_status_email_title()}</h4>
        <p className="m-0 text-sm text-fg-muted">{m.employer_job_auto_status_email_hint({ days: days(rules?.auto_rejection_email_grace_days) })}</p>
        <FormField
          name="auto_rejection_email_body"
          label={<span className="inline-flex items-center gap-2"><MailIcon aria-hidden />{m.employer_job_auto_status_email_body()}</span>}
          description={m.employer_job_auto_status_variables({ job_title: '{job_title}', company_name: '{company_name}', auto_reject_weeks: '{auto_reject_weeks}' })}
          rules={{ validate: (value, values) => !values.auto_reject_stale_applications || Boolean(value?.trim()) || m.employer_job_auto_status_email_body_required() }}
        >
          <Textarea rows={7} maxLength={1000} showCount disabled={!enabled} />
        </FormField>
      </div>
    </section>
  )
}
