import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import {
  JOB_REPORT_REASON_OPTIONS,
  submitJobReport,
} from '@/entities/job/job-report'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Select, Textarea } from '@/shared/ui/core'

const EMPTY = { reason: null, detail: '' }

export default function ReportJobModal({
  jobPublicId,
  jobTitle,
  onClose,
  onSubmitted,
  open,
}) {
  const form = useAppForm({ defaultValues: EMPTY })
  const mutation = useMutation({
    mutationFn: (payload) => submitJobReport(jobPublicId, payload),
    onSuccess: (report) => {
      message.success('Đã gửi báo cáo. Quản trị viên sẽ xem xét trước khi kết luận.')
      form.reset(EMPTY)
      onSubmitted?.(report)
      onClose()
    },
    onError: (error) => {
      if (!applyServerErrors(form, error, { fields: ['reason', 'detail'] }).length) {
        message.error(getApiErrorMessage(error, 'Không thể gửi báo cáo lúc này.'))
      }
    },
  })
  const resetMutation = mutation.reset
  const { reset } = form

  useEffect(() => {
    if (open) {
      reset(EMPTY)
      resetMutation()
    }
  }, [open, reset, resetMutation])

  function handleClose() {
    if (mutation.isPending) return
    form.reset(EMPTY)
    onClose()
  }

  return (
    <Dialog
      dismissible={!mutation.isPending}
      centered
      onClose={handleClose}
      open={open}
      className="[--ds-dialog-width:600px]"
      title={(
        <span className="block text-center text-xl font-bold text-[var(--brand-primary)] sm:text-2xl">
          Phản ánh tin tuyển dụng không chính xác
        </span>
      )}
    >
      <p className="mx-auto mb-5 max-w-xl text-center text-sm leading-6 text-slate-600">
        Hãy tìm hiểu kỹ về nhà tuyển dụng và công việc bạn ứng tuyển. Nếu thấy
        thông tin không đúng, hãy gửi phản ánh để quản trị viên kiểm tra.
      </p>
      <p className="mb-5 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
        <strong className="mr-2 font-semibold text-slate-900">Tin tuyển dụng:</strong>
        <span className="break-words">{jobTitle}</span>
      </p>
      <FormProvider {...form}>
        <form
          noValidate
          className="ds-form-legacy"
          onSubmit={form.handleSubmit((values) => mutation.mutate({
            reason: values.reason,
            detail: values.detail?.trim() || '',
          }))}
        >
          <FormField name="reason" label="Lý do báo cáo" required={false} rules={{ required: 'Chọn lý do báo cáo.' }}>
            <Select
              aria-label="Lý do báo cáo"
              options={JOB_REPORT_REASON_OPTIONS}
              placeholder="Chọn vấn đề bạn phát hiện"
              size="lg"
            />
          </FormField>
          <FormField
            name="detail"
            label="Mô tả chi tiết"
            optional
            rules={{
              validate: (value, values) => values.reason !== 'other' || Boolean(value?.trim()) || 'Mô tả cụ thể khi chọn “Lý do khác”.',
              deps: ['reason'],
            }}
          >
            <Textarea
              aria-label="Mô tả chi tiết"
              rows={4}
              maxLength={1000}
              placeholder="Cung cấp thông tin giúp quản trị viên kiểm tra chính xác hơn."
              showCount
            />
          </FormField>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              className="min-h-11 w-full sm:w-auto"
              disabled={mutation.isPending}
              onClick={handleClose}
            >
              Hủy
            </Button>
            <Button
              className="min-h-11 w-full sm:w-auto"
              type="submit"
              loading={mutation.isPending}
              variant="primary"
            >
              Gửi báo cáo
            </Button>
          </div>
        </form>
      </FormProvider>
    </Dialog>
  )
}
