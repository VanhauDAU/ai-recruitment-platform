import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { cx } from '@/shared/lib/cx'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Sheet } from '@/shared/ui/core'
import {
  announcementEditorIssues,
  announcementEditorValues,
  announcementRevisionPayload,
} from '../model/editor-model'
import {
  ContentStep,
  PreviewStep,
  ScheduleStep,
  TargetStep,
  TypeStep,
} from './AnnouncementEditorSteps'

const FORM_ID = 'announcement-editor-form'
const STEPS = [
  { title: 'Nội dung', fields: ['internal_name', 'message_vi', 'message_en', 'badge_vi', 'badge_en'] },
  {
    title: 'Loại & CTA',
    fields: [
      'kind', 'icon', 'cta_mode', 'cta_label_vi', 'cta_label_en', 'cta_url', 'dismiss_mode', 'snooze_seconds',
      'theme_mode', 'theme_preset', 'color_accent', 'color_bg_from', 'color_bg_to', 'color_fg',
      'background_image', 'background_fit', 'background_position', 'background_overlay',
    ],
  },
  { title: 'Đối tượng', fields: ['surfaces', 'auth_audiences', 'roles', 'include_path_prefixes', 'exclude_path_prefixes'] },
  { title: 'Lịch & ưu tiên', fields: ['starts_at', 'ends_at', 'priority', 'animation', 'display_seconds'] },
  { title: 'Xem trước', fields: [] },
]
const LAST_STEP = STEPS.length - 1
const ALL_FIELDS = STEPS.flatMap((step) => step.fields)
// Lỗi DRF của revision nằm dưới `revision.<ô>`; tên ô trên form không có tiền tố.
const SERVER_ALIASES = Object.fromEntries(ALL_FIELDS.map((field) => [`revision.${field}`, field]))
const stepOf = (field) => Math.max(STEPS.findIndex((step) => step.fields.includes(field)), 0)

function StepRail({ current, onSelect }) {
  return (
    <ol className="grid grid-cols-5 gap-1.5">
      {STEPS.map((step, index) => {
        const isCurrent = index === current
        return (
          <li key={step.title} className="min-w-0">
            <button
              type="button"
              aria-current={isCurrent ? 'step' : undefined}
              disabled={index > current}
              onClick={() => onSelect(index)}
              className={cx(
                'flex w-full min-w-0 items-center justify-center gap-2 rounded-lg border-b-2 px-1 py-2 text-xs font-semibold sm:justify-start sm:px-2 sm:text-sm',
                isCurrent ? 'border-brand text-fg' : 'border-transparent text-fg-muted',
                index > current && 'cursor-not-allowed opacity-60',
              )}
            >
              <span
                aria-hidden
                className={cx(
                  'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs',
                  index < current ? 'border-success bg-success text-surface' : isCurrent ? 'border-brand bg-brand-soft text-brand-strong' : 'border-line-strong',
                )}
              >
                {index < current ? <CheckIcon className="size-3.5" /> : index + 1}
              </span>
              <span className={cx('truncate', !isCurrent && 'max-sm:sr-only')}>{step.title}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

/** Trình soạn nhiều bước (tạo mới hoặc revision mới); giá trị các bước giữ nguyên khi chuyển bước. */
export default function AnnouncementEditor({ announcements = [], detail = null, open, pending = false, onClose, onSubmit }) {
  const form = useAppForm({ defaultValues: announcementEditorValues(detail) })
  const [step, setStep] = useState(0)
  const [issues, setIssues] = useState([])

  useEffect(() => {
    const subscription = form.watch(() => setIssues((current) => (current.length ? [] : current)))
    return () => subscription.unsubscribe()
  }, [form])

  const goTo = (index) => {
    setIssues([])
    setStep(index)
  }

  const submit = form.handleSubmit(async (values) => {
    const nextIssues = announcementEditorIssues(values)
    setIssues(nextIssues)
    if (nextIssues.length) return
    try {
      await onSubmit({ internal_name: values.internal_name.trim(), revision: announcementRevisionPayload(values) })
    } catch (error) {
      const fields = applyServerErrors(form, error, { fields: ALL_FIELDS, aliases: SERVER_ALIASES })
      if (fields.length) setStep(stepOf(fields[0]))
      else message.error(getApiErrorMessage(error))
    }
  })

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (step === LAST_STEP) await submit()
    else if (await form.trigger(STEPS[step].fields)) goTo(step + 1)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      dismissible={!pending}
      title={detail ? 'Tạo revision mới' : 'Tạo thông báo mới'}
      footer={(
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button disabled={pending} onClick={onClose}>{m.ui_cancel()}</Button>
          <div className="flex flex-wrap gap-2">
            {step > 0 && (
              <Button icon={<ArrowLeftIcon aria-hidden />} disabled={pending} onClick={() => goTo(step - 1)}>Quay lại</Button>
            )}
            {step < LAST_STEP ? (
              <Button type="submit" form={FORM_ID} variant="primary" iconRight={<ArrowRightIcon aria-hidden />}>Tiếp tục</Button>
            ) : (
              <Button type="submit" form={FORM_ID} variant="primary" icon={<CheckIcon aria-hidden />} loading={pending}>
                {detail ? 'Lưu revision mới' : 'Tạo bản nháp'}
              </Button>
            )}
          </div>
        </div>
      )}
    >
      <FormProvider {...form}>
        <form id={FORM_ID} noValidate onSubmit={handleSubmit} className="grid gap-5">
          <StepRail current={step} onSelect={goTo} />
          {step === 0 && <ContentStep detail={detail} />}
          {step === 1 && <TypeStep />}
          {step === 2 && <TargetStep />}
          {step === 3 && <ScheduleStep />}
          {step === 4 && <PreviewStep announcements={announcements} />}
          {issues.length > 0 && (
            <Alert tone="danger" title="Cần hoàn thiện cấu hình">
              <ul className="m-0 list-disc pl-5">
                {issues.map((issue) => <li key={issue}>{issue}</li>)}
              </ul>
            </Alert>
          )}
        </form>
      </FormProvider>
    </Sheet>
  )
}
