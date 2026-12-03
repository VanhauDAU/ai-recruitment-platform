import { ChevronDownIcon, MailIcon, ZapIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useFormContext, useFormState, useWatch } from 'react-hook-form'
import { useApplicationRules } from '@/entities/application/application'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { Badge, FormField, Select, Switch, Textarea } from '@/shared/ui/core'

const FIELDS = ['auto_reject_after_days', 'auto_rejection_email_body']

/**
 * Tự chuyển hồ sơ quá hạn chưa xử lý sang "Chưa phù hợp" và gửi email báo ứng viên. Công tắc
 * luôn ở đầu khối; phần chi tiết thu gọn mặc định và tự mở khi có ô lỗi. Thu gọn chỉ ẩn
 * (`hidden`) để các ô vẫn đăng ký kiểm tra với form.
 */
export default function AutomaticApplicationStatusFields() {
  const { getValues, resetField, trigger } = useFormContext()
  const { errors } = useFormState({ name: FIELDS })
  const [enabled, period] = useWatch({ name: ['auto_reject_stale_applications', 'auto_reject_after_days'] })
  const [open, setOpen] = useState(false)
  const rules = useApplicationRules()
  const defaultDays = rules?.auto_reject_default_days
  const hasError = FIELDS.some((name) => errors[name])
  // Có ô lỗi thì mở ra và giữ mở (sửa xong lỗi khối không tự gập lại).
  if (hasError && !open) setOpen(true)
  const periodLabel = rules?.auto_reject_after_day_choices?.find((choice) => choice.value === period)?.label

  useEffect(() => {
    // Tin mới chưa chọn số ngày: điền mặc định admin cấu hình, không tính là "đã sửa".
    if (defaultDays && getValues('auto_reject_after_days') == null) {
      resetField('auto_reject_after_days', { defaultValue: defaultDays })
    }
  }, [defaultDays, getValues, resetField])
  const days = (value) => (value != null ? m.employer_job_auto_status_days({ count: value }) : m.employer_job_auto_status_few_days())

  return (
    <section aria-labelledby="automatic-application-status-title" className="flex flex-col overflow-hidden rounded-xl border border-line bg-canvas">
      <div className="flex items-start gap-3 p-4">
        <h3 className="m-0 min-w-0 flex-1 text-sm font-normal">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="automatic-application-status-details"
            onClick={() => setOpen(!open)}
            className="flex w-full min-w-0 items-start gap-3 text-left"
          >
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"><ZapIcon /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span id="automatic-application-status-title" className="font-semibold">{m.employer_job_auto_status_title()}</span>
                <Badge tone="danger">{m.employer_job_auto_status_new()}</Badge>
              </span>
              <span className="mt-0.5 block text-sm text-fg-muted">
                {enabled ? m.employer_job_auto_status_on({ period: periodLabel || days(period) }) : m.employer_job_auto_status_off()}
              </span>
            </span>
            <ChevronDownIcon aria-hidden className={cx('mt-1.5 shrink-0 text-fg-muted transition-transform', open && 'rotate-180')} />
          </button>
        </h3>
        <FormField name="auto_reject_stale_applications" valueProp="checked" rules={{ onChange: () => trigger('auto_rejection_email_body') }}>
          <Switch aria-label={m.employer_job_auto_status_switch_aria()} />
        </FormField>
      </div>
      <div id="automatic-application-status-details" hidden={!open} className="flex flex-col gap-4 border-t border-line bg-surface p-4">
        <p className="m-0 text-sm text-fg-muted">{m.employer_job_auto_status_intro()}</p>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p className="m-0 min-w-0 flex-1 text-sm">
            {m.employer_job_auto_status_rule_before()} <strong>{m.employer_job_auto_status_rule_status()}</strong> {m.employer_job_auto_status_rule_after()}
          </p>
          <FormField name="auto_reject_after_days">
            <Select
              className="w-full sm:w-32"
              aria-label={m.employer_job_auto_status_period_aria()}
              disabled={!enabled || !rules}
              options={rules?.auto_reject_after_day_choices || []}
            />
          </FormField>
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
      </div>
    </section>
  )
}
