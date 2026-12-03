import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { FormProvider, useWatch } from 'react-hook-form'
import { ListIcon, UserIcon } from 'lucide-react'
import { RECRUITER_VISIBILITY_QUERY_KEY } from '@/entities/job/candidate-preferences'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { EXPERIENCE_OPTIONS, toFormValues } from '../model/job-preferences-fields'
import { jobPreferenceFieldErrors, saveJobPreferences } from '../model/save-job-preferences'
import {
  desiredPositionValidationError,
  MAX_CUSTOM_DESIRED_POSITIONS,
  MAX_DESIRED_SPECIALIZATIONS,
  MAX_PREFERRED_SKILLS,
  normalizeDesiredPositionOthers,
} from '../model/specialization-limit'
import { useJobPreferenceCatalog } from '../model/use-job-preference-catalog'
import DesiredPositionTagsInput from './DesiredPositionTagsInput'
import JobSpecializationPicker from './JobSpecializationPicker'
import { Button, Checkbox, Combobox, FormField, NumberField, RadioGroup, Select, Switch } from '@/shared/ui/core'
import './job-preferences-form.css'

const GENDER_OPTIONS = [
  { value: 'female', label: 'Nữ' },
  { value: 'male', label: 'Nam' },
  { value: 'unspecified', label: 'Không xác định' },
]

export default function JobPreferencesForm({ preference, profile, onProfileSaved, onSaved, onSkip, submitLabel = 'Hoàn thành', variant = 'default', renderFooter }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: { ...toFormValues(preference), gender: profile?.gender || null } })
  const { control, getValues, reset, setError, setValue, trigger } = form
  const [saving, setSaving] = useState(false)
  const isAccountSettings = variant === 'settings'
  const {
    categories,
    loading: catalogLoading,
    provinceOptions,
    skillOptions,
    specializationSuggestions,
  } = useJobPreferenceCatalog({ includeSkills: isAccountSettings })

  const [desiredSpecializationIds, desiredPositionOthers, desiredSalaryVnd, experienceLevel, preferredProvinceIds, gender] = useWatch({
    control,
    name: ['desired_specialization_ids', 'desired_position_others', 'desired_salary_vnd', 'experience_level', 'preferred_province_ids', 'gender'],
  })

  const isValid = useMemo(() => {
    if (isAccountSettings && !gender) return false
    if (desiredPositionValidationError(desiredSpecializationIds, desiredPositionOthers)) return false
    if (desiredSalaryVnd == null || desiredSalaryVnd < 1) return false
    if (!experienceLevel) return false
    if (!preferredProvinceIds || preferredProvinceIds.length < 1) return false
    return true
  }, [isAccountSettings, gender, desiredPositionOthers, desiredSpecializationIds, desiredSalaryVnd, experienceLevel, preferredProvinceIds])

  useEffect(() => {
    reset({ ...toFormValues(preference), gender: profile?.gender || null })
  }, [preference, profile, reset])

  async function handleSubmit(values) {
    setSaving(true)
    try {
      const { gender, ...preferenceValues } = values
      const preservedSkillIds = preferenceValues.preferred_skill_ids
        ?? toFormValues(preference).preferred_skill_ids
      const [saved] = await Promise.all([
        saveJobPreferences({ ...preferenceValues, preferred_skill_ids: preservedSkillIds }, preference),
        variant === 'settings' ? onProfileSaved?.({ gender }) : null,
      ])
      queryClient.invalidateQueries({ queryKey: RECRUITER_VISIBILITY_QUERY_KEY })
      if (!saved.recruiter_visibility_consent) queryClient.invalidateQueries({ queryKey: ['my-cvs'] })
      message.success('Đã lưu nhu cầu công việc của bạn.')
      onSaved?.(saved)
    } catch (error) {
      const fieldErrors = jobPreferenceFieldErrors(error)
      if (fieldErrors.length) {
        fieldErrors.forEach(({ name, errors }) => setError(name, { type: 'server', message: errors[0] }))
        const [{ errors, label }] = fieldErrors
        message.error(`Chưa thể cập nhật trường “${label}”. ${errors[0]}`)
        return
      }
      message.error(getApiErrorMessage(error, 'Không thể cập nhật nhu cầu công việc. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  function handleInvalid(errors) {
    const firstError = Object.values(errors)[0]?.message
    message.warning(firstError || 'Vui lòng hoàn thiện các thông tin bắt buộc trước khi cập nhật.')
  }

  const labelClassName = 'font-semibold text-slate-800'
  const customPositionCount = normalizeDesiredPositionOthers(desiredPositionOthers).length
  const standardPositionIds = desiredSpecializationIds || []

  function selectSuggestedPosition(id) {
    const currentIds = getValues('desired_specialization_ids') || []
    if (currentIds.includes(id)) return true
    if (currentIds.length >= MAX_DESIRED_SPECIALIZATIONS) return false
    setValue('desired_specialization_ids', [...currentIds, id], { shouldDirty: true })
    trigger('desired_specialization_ids')
    return true
  }

  const footerNode = renderFooter
    ? renderFooter({ saving, catalogLoading, onSkip, isValid })
    : (
      <div className="mt-6 flex flex-wrap gap-3">
        {onSkip && <Button size="lg" onClick={onSkip}>Tôi sẽ hoàn thiện sau</Button>}
        <Button variant="primary" type="submit" size="lg" loading={saving} disabled={catalogLoading || !isValid}>{submitLabel}</Button>
      </div>
    )

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit(handleSubmit, handleInvalid)} className="job-preferences-form space-y-1">
        {isAccountSettings && (
          <>
            <section className="border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wide"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserIcon /></span>Thông tin cá nhân</h2>
              <FormField
                name="gender"
                group
                required={false}
                label={<span className={labelClassName}>Giới tính <span className="text-red-500">*</span></span>}
                rules={{ required: 'Vui lòng chọn giới tính.' }}
                className="!mb-0 mt-2"
              >
                <RadioGroup direction="row" options={GENDER_OPTIONS} className="flex flex-wrap gap-x-6 gap-y-1" />
              </FormField>
            </section>
            <h2 className="flex items-center gap-2 pt-2 text-xs font-bold text-slate-700 uppercase tracking-wide"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500"><ListIcon /></span>Nhu cầu công việc</h2>
          </>
        )}
        <FormField
          name="desired_specialization_ids"
          label={<span className={labelClassName}>Chọn tối đa 5 vị trí chuyên môn. Không thấy vị trí của bạn thì gõ thêm bên dưới nhé. <span className="text-red-500">*</span></span>}
          rules={{
            validate: (value, values) => desiredPositionValidationError(value, values.desired_position_others) || true,
            deps: ['desired_position_others'],
          }}
        >
          <JobSpecializationPicker
            categories={categories}
            disabled={catalogLoading}
            maxSelections={MAX_DESIRED_SPECIALIZATIONS}
          />
        </FormField>

        <FormField name="desired_position_others" label={<span className={isAccountSettings ? 'text-xs text-slate-500' : labelClassName}>Nhập tối đa 5 vị trí chuyên môn không có trong danh mục</span>}>
          <DesiredPositionTagsInput
            availableSlots={Math.max(0, MAX_CUSTOM_DESIRED_POSITIONS - customPositionCount)}
            availableSuggestionSlots={Math.max(0, MAX_DESIRED_SPECIALIZATIONS - standardPositionIds.length)}
            disabled={catalogLoading}
            selectedSuggestionIds={standardPositionIds}
            suggestions={specializationSuggestions}
            onSuggestionSelect={selectSuggestedPosition}
          />
        </FormField>

        {isAccountSettings && (
          <FormField
            name="preferred_skill_ids"
            label={<span className={labelClassName}>Kỹ năng</span>}
            rules={{ validate: (value) => (value || []).length <= MAX_PREFERRED_SKILLS || `Chỉ được chọn tối đa ${MAX_PREFERRED_SKILLS} kỹ năng.` }}
          >
            <Combobox
              multiple
              loading={catalogLoading}
              options={skillOptions}
              placeholder="Chọn kỹ năng"
              className="!min-h-9 !w-full !rounded-lg"
            />
          </FormField>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <FormField
            name="desired_salary_vnd"
            required={false}
            label={<span className={labelClassName}>Mức lương mong muốn <span className="text-red-500">*</span></span>}
            rules={{
              validate: (value) => {
                if (value == null) return 'Vui lòng nhập mức lương mong muốn.'
                if (value < 1) return 'Mức lương phải lớn hơn 0.'
                return true
              },
            }}
          >
            <NumberField
              className="!h-9 !w-full !rounded-lg"
              min={1}
              format={{ maximumFractionDigits: 0 }}
              inputMode="numeric"
              placeholder="0"
              suffix={isAccountSettings ? 'VND' : 'VND / tháng'}
            />
          </FormField>

          <FormField
            name="experience_level"
            required={false}
            label={<span className={labelClassName}>Kinh nghiệm <span className="text-red-500">*</span></span>}
            rules={{ required: 'Vui lòng chọn kinh nghiệm.' }}
          >
            <Select options={EXPERIENCE_OPTIONS} placeholder="Chọn kinh nghiệm" className="!h-9 !w-full !rounded-lg" />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <FormField
            name="preferred_province_ids"
            required={false}
            label={<span className={labelClassName}>Địa điểm làm việc <span className="text-red-500">*</span></span>}
            rules={{ validate: (value) => (value || []).length >= 1 || 'Vui lòng chọn ít nhất một tỉnh/thành.' }}
          >
            <Combobox multiple loading={catalogLoading} options={provinceOptions} placeholder="Chọn tỉnh/thành" className="!min-h-9 !w-full !rounded-lg" />
          </FormField>
        </div>

        {isAccountSettings ? (
          <FormField name="willing_to_relocate" valuePropName="checked" className="!mb-2">
            <Checkbox className="text-xs text-slate-700">Tôi có thể thay đổi địa điểm làm việc</Checkbox>
          </FormField>
        ) : (
          <div className="mb-2 flex items-center gap-3">
            <FormField name="willing_to_relocate" valuePropName="checked" className="!mb-0">
              <Switch labels={['Có', 'Không']} size="sm" aria-label="Sẵn sàng thay đổi địa điểm làm việc" />
            </FormField>
            <span className="text-xs text-slate-700">Sẵn sàng thay đổi địa điểm làm việc</span>
          </div>
        )}

        <div className={isAccountSettings ? 'space-y-1.5 text-xs text-slate-700' : 'space-y-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700'}>
          <FormField name="ai_recommendation_consent" valuePropName="checked" className="!mb-0">
            <Checkbox className="text-xs">Đồng ý để hệ thống gợi ý việc làm dựa trên nhu cầu công việc của tôi.</Checkbox>
          </FormField>
          <FormField name="recruiter_visibility_consent" valuePropName="checked" className="!mb-0">
            <Checkbox className="text-xs">
              Đồng ý cho phép nhà tuyển dụng tìm thấy và xem thông tin hồ sơ/CV của tôi.
            </Checkbox>
          </FormField>
        </div>

        {footerNode}
      </form>
    </FormProvider>
  )
}
