import { MailIcon, RotateCwIcon } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { JobCategoryTreePicker } from '@/entities/job/job'
import { locationQueries } from '@/entities/system/location'
import {
  JOB_ALERT_EMPLOYMENT_TYPE_OPTIONS,
  JOB_ALERT_EXPERIENCE_OPTIONS,
  JOB_ALERT_FREQUENCY_OPTIONS,
  JOB_ALERT_SALARY_OPTIONS,
  JOB_ALERT_SCOPE_OPTIONS,
  JOB_ALERT_WORK_TYPE_OPTIONS,
  jobAlertFormValues,
  jobAlertPayload,
} from '../model/job-alert-form'
import { useAppForm } from '@/shared/lib/forms'
import './job-alert-form.css'
import { Alert, Button, Combobox, Dialog, Field, FormField, Input, RadioGroup, Select } from '@/shared/ui/core'

const FORM_ID = 'candidate-job-alert-form'
const FIELD = 'job-alert-form__field'

export default function JobAlertFormModal({
  alert,
  catalogError = false,
  catalogRetrying = false,
  categories,
  categoriesLoading,
  email,
  initialValues,
  onCancel,
  onRetryCatalog,
  onSubmit,
  open,
  provinces,
  provincesLoading,
  saving,
  submitDisabled = false,
}) {
  const form = useAppForm({ defaultValues: jobAlertFormValues(null) })
  const { reset, setValue, control } = form
  const provinceId = useWatch({ control, name: 'province_id' })
  const frequency = useWatch({ control, name: 'frequency' })
  const editing = Boolean(alert)
  const title = editing ? 'Chỉnh sửa thông báo việc làm' : 'Tạo thông báo việc làm mới'
  const wardsQuery = useQuery({
    ...locationQueries.wards(provinceId),
    enabled: open && Boolean(provinceId),
  })

  useEffect(() => {
    if (open) reset(jobAlertFormValues(alert || initialValues))
  }, [alert, initialValues, open, reset])

  function handleCancel() {
    reset(jobAlertFormValues(null))
    onCancel()
  }

  return (
    <Dialog
      dismissible={!saving}
      open={open}
      className="[--ds-dialog-width:720px] !top-3 !max-w-[calc(100vw-20px)]"
      bodyClassName="max-h-[calc(100vh-180px)] overflow-y-auto"
      title={<span className="block text-center text-lg font-bold text-slate-800">{title}</span>}
      onClose={handleCancel}
      footer={(
        <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] gap-3">
          <Button disabled={saving} onClick={handleCancel} className="!m-0 !h-10 !w-full !rounded-md !border-0 !bg-slate-100 !font-semibold">
            Hủy
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            loading={saving}
            disabled={submitDisabled || catalogError}
            className="!m-0 !h-10 !w-full !rounded-md !font-semibold"
          >
            {editing ? 'Lưu thay đổi' : 'Tạo thông báo'}
          </Button>
        </div>
      )}
    >
      {initialValues?.prefillNotice && (
        <Alert
          tone="info"
          className="mb-4"
          title="Kiểm tra lại bộ lọc chọn nhiều giá trị"
          description={initialValues.prefillNotice}
        />
      )}
      {catalogError && (
        <Alert
          tone="error"
          className="mb-4"
          title="Không thể tải đầy đủ ngành nghề hoặc địa điểm"
          description="Vui lòng tải lại danh mục trước khi lưu thay đổi."
          action={(
            <Button icon={<RotateCwIcon />} loading={catalogRetrying} onClick={onRetryCatalog}>
              Thử lại
            </Button>
          )}
        />
      )}
      <FormProvider {...form}>
        <form id={FORM_ID} noValidate onSubmit={form.handleSubmit((values) => onSubmit(jobAlertPayload(values)))}>
          <FormField
            name="keyword"
            label="Từ khóa tìm kiếm"
            className={FIELD}
            rules={{
              validate: (value) => Boolean(String(value || '').trim()) || 'Vui lòng nhập từ khóa việc làm.',
              maxLength: { value: 255, message: 'Từ khóa không được dài quá 255 ký tự.' },
            }}
            required
          >
            {({ fieldState: _fieldState, ...field }) => (
              <Input
                {...field}
                autoFocus
                placeholder="Ví dụ: Frontend Developer"
                maxLength={255}
                onClear={() => field.onChange('')}
              />
            )}
          </FormField>

          <div className="grid gap-x-4 sm:grid-cols-2">
            <FormField name="keyword_scope" label="Phạm vi từ khóa" className={FIELD}>
              <Select options={JOB_ALERT_SCOPE_OPTIONS} />
            </FormField>
            <FormField name="category_ids" label="Vị trí chuyên môn" className={FIELD}>
              <JobCategoryTreePicker
                ariaLabel="Ngành nghề"
                categories={categories}
                disabled={catalogError}
                loading={categoriesLoading}
                showSelectionChips
              />
            </FormField>
            <FormField name="province_id" label="Tỉnh/Thành phố" className={FIELD}>
              {({ fieldState: _fieldState, ...field }) => (
                <Combobox
                  {...field}
                  loading={provincesLoading}
                  disabled={catalogError}
                  options={provinces.map((province) => ({ value: province.id, label: province.name }))}
                  placeholder="Tất cả tỉnh/thành phố"
                  onChange={(value) => {
                    field.onChange(value || null)
                    setValue('ward_id', null)
                  }}
                />
              )}
            </FormField>
            <FormField name="ward_id" label="Phường/Xã" className={FIELD}>
              <Combobox
                disabled={!provinceId}
                loading={wardsQuery.isFetching}
                options={(wardsQuery.data || []).map((ward) => ({ value: ward.id, label: ward.name }))}
                placeholder={provinceId ? 'Tất cả phường/xã' : 'Chọn tỉnh/thành trước'}
              />
            </FormField>
            <FormField name="salary_bucket" label="Mức lương" className={FIELD}>
              <Combobox options={JOB_ALERT_SALARY_OPTIONS} placeholder="Tất cả mức lương" />
            </FormField>
            <FormField name="experience_years" label="Kinh nghiệm" className={FIELD}>
              <Combobox options={JOB_ALERT_EXPERIENCE_OPTIONS} placeholder="Tất cả kinh nghiệm" />
            </FormField>
            <FormField name="work_type" label="Hình thức làm việc" className={FIELD}>
              <Combobox options={JOB_ALERT_WORK_TYPE_OPTIONS} placeholder="Tất cả hình thức" />
            </FormField>
            <FormField name="employment_type" label="Loại hình công việc" className={FIELD}>
              <Combobox options={JOB_ALERT_EMPLOYMENT_TYPE_OPTIONS} placeholder="Tất cả loại hình" />
            </FormField>
          </div>

          <div className="grid gap-x-4 border-t border-slate-100 pt-3 sm:grid-cols-2">
            <FormField
              name="frequency"
              label="Tần suất nhận thông báo"
              group
              className={FIELD}
              description={frequency === 'weekly' ? 'Gửi lúc 08:00 thứ Hai hằng tuần.' : 'Gửi lúc 08:00 hằng ngày.'}
            >
              <RadioGroup
                aria-label="Tần suất nhận thông báo"
                options={JOB_ALERT_FREQUENCY_OPTIONS}
                direction="row"
                className="flex min-h-8 flex-wrap items-center gap-x-5 gap-y-2"
              />
            </FormField>
            <Field label="Email nhận thông báo" className={FIELD}>
              <Input
                aria-label="Email nhận thông báo"
                prefix={<MailIcon />}
                value={email || ''}
                readOnly
              />
            </Field>
          </div>

          <p className="rounded-md bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
            Chỉ gửi việc làm mới khớp tiêu chí tới email đăng nhập đã xác thực; địa chỉ này không được chia sẻ với nhà tuyển dụng.
          </p>
        </form>
      </FormProvider>
    </Dialog>
  )
}
