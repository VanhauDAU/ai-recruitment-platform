import { useMutation } from '@tanstack/react-query'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import { COMPANY_REPORT_REASON_OPTIONS, submitCompanyReport } from '@/entities/company/company-report'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Alert, Button, Combobox, Dialog, FormField, RadioGroup, Textarea } from '@/shared/ui/core'

const DETAIL_MAX_LENGTH = 2000
const OTHER_DETAIL_MIN_LENGTH = 10

const FIELDS = ['reason', 'section_key', 'detail']
const EMPTY = { reason: null, section_key: '', detail: '' }

// Lỗi của một ô là mảng thông báo dưới tên ô đó.
function fieldErrors(error) {
  const data = error?.response?.data
  return FIELDS.filter((name) => Array.isArray(data?.[name]))
}

// Máy chủ từ chối cả báo cáo (`{"detail": "<chuỗi>"}`), điển hình là ứng viên
// còn một báo cáo đang chờ xử lý cho chính công ty này: hiện ở đầu form.
function isRejected(error) {
  return error?.response?.status === 400 && fieldErrors(error).length === 0
}

export default function ReportCompanyModal({ company, sections = [], open, onClose }) {
  const form = useAppForm({ defaultValues: EMPTY })
  const mutation = useMutation({
    mutationFn: (payload) => submitCompanyReport(company.public_id, payload),
    onSuccess: () => {
      message.success('Đã gửi báo cáo. Quản trị viên sẽ xem xét trước khi kết luận.')
      onClose()
    },
    onError: (error) => {
      if (applyServerErrors(form, error, { fields: FIELDS }).length) return
      if (!isRejected(error)) message.error(getApiErrorMessage(error, 'Không thể gửi báo cáo lúc này.'))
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

  function close() {
    if (!mutation.isPending) onClose()
  }

  return (
    <Dialog
      dismissible={!mutation.isPending}
      centered
      onClose={close}
      open={open}
      className="[--ds-dialog-width:560px]"
      title={<span className="text-lg font-bold text-slate-900">Báo cáo thông tin công ty</span>}
    >
      <p className="mb-5 rounded-lg bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
        <strong className="mr-2 font-semibold text-slate-900">Công ty:</strong>
        <span className="break-words">{company.name}</span>
      </p>
      {isRejected(mutation.error) && (
        <Alert
          className="mb-4"
          tone="warning"
          title={getApiErrorMessage(mutation.error, 'Bạn đã báo cáo công ty này và báo cáo đang chờ xử lý.')}
        />
      )}
      <FormProvider {...form}>
        <form
          noValidate
          className="ds-form-legacy"
          onSubmit={form.handleSubmit((values) => mutation.mutate({
            reason: values.reason,
            section_key: values.section_key || '',
            detail: values.detail?.trim() || '',
          }))}
        >
          <FormField name="reason" label="Lý do báo cáo" group required={false} rules={{ required: 'Chọn lý do báo cáo.' }}>
            <RadioGroup options={COMPANY_REPORT_REASON_OPTIONS} />
          </FormField>
          {sections.length > 0 && (
            <FormField name="section_key" label="Phần thông tin liên quan" optional>
              <Combobox
                aria-label="Phần thông tin liên quan"
                options={sections.map(({ key, title }) => ({ value: key, label: title }))}
                placeholder="Không chọn phần cụ thể"
              />
            </FormField>
          )}
          <FormField
            name="detail"
            label="Mô tả chi tiết"
            optional
            rules={{
              validate: (value, values) => values.reason !== 'other'
                || (value || '').trim().length >= OTHER_DETAIL_MIN_LENGTH
                || `Mô tả ít nhất ${OTHER_DETAIL_MIN_LENGTH} ký tự khi chọn “Lý do khác”.`,
              deps: ['reason'],
            }}
          >
            <Textarea
              aria-label="Mô tả chi tiết"
              rows={4}
              maxLength={DETAIL_MAX_LENGTH}
              placeholder="Nêu thông tin chưa đúng và căn cứ để quản trị viên kiểm tra."
              showCount
            />
          </FormField>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button className="min-h-11 w-full sm:w-auto" disabled={mutation.isPending} onClick={close}>
              Hủy
            </Button>
            <Button className="min-h-11 w-full sm:w-auto" type="submit" loading={mutation.isPending} variant="primary">
              Gửi báo cáo
            </Button>
          </div>
        </form>
      </FormProvider>
    </Dialog>
  )
}
