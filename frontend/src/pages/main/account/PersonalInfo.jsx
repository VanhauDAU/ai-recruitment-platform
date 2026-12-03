import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CameraIcon, CircleHelpIcon, UserIcon } from 'lucide-react'
import { FormProvider } from 'react-hook-form'
import { AvatarEditorModal, updateProfile } from '@/features/common/account/edit-profile'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { useSession } from '@/entities/account/session'
import { candidateProfileKeys, getCandidateProfile, updateCandidateProfile } from '@/entities/account/candidate-profile'
import { m } from '@/shared/config/i18n'
import { addYears, localDayKey } from '@/shared/lib/date-time'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Avatar, Button, DatePicker, Field, FormField, Input, SkeletonBlock, Textarea, Tooltip } from '@/shared/ui/core'

// Số điện thoại VN: 0 hoặc +84 rồi 9-10 chữ số (khớp validate backend).
const PHONE_PATTERN = /^(0|\+84)\d{9,10}$/
// Khớp validate backend (apps/candidates/api/serializers/profile.py).
const MIN_AGE = 15
const BIO_MAX_LENGTH = 1000
const FIELD_NAMES = ['full_name', 'phone', 'date_of_birth', 'bio']

const label = (text, required = false) => (
  <span className="text-sm font-semibold text-slate-800">
    {text} {required && <span className="text-red-500">*</span>}
  </span>
)

// Chặn ngày tương lai và người chưa đủ 15 tuổi ngay trên lịch.
const latestBirthDate = () => localDayKey(addYears(new Date(), -MIN_AGE))

// Trang "Thông tin cá nhân": họ tên + SĐT lưu vào tài khoản (/auth/me/), ngày sinh +
// giới thiệu lưu vào hồ sơ ứng viên (/candidate/profile/); email khoá (đổi email đi qua
// luồng xác thực riêng). Card trắng trên nền xám của layout.
export default function PersonalInfo() {
  const { user, setCurrentUser } = useSession()
  const queryClient = useQueryClient()
  const profileQuery = useQuery({ queryKey: candidateProfileKeys.me, queryFn: getCandidateProfile })
  const [saving, setSaving] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)

  const form = useAppForm({
    values: {
      full_name: user?.full_name || '',
      phone: user?.phone || '',
      date_of_birth: profileQuery.data?.date_of_birth || '',
      bio: profileQuery.data?.bio || '',
    },
    resetOptions: { keepDirtyValues: true },
  })

  async function handleSave(values) {
    setSaving(true)
    try {
      const [updatedUser, updatedProfile] = await Promise.all([
        updateProfile({ full_name: values.full_name.trim(), phone: (values.phone || '').trim() }),
        updateCandidateProfile({
          date_of_birth: values.date_of_birth || null,
          bio: (values.bio || '').trim(),
        }),
      ])
      setCurrentUser(updatedUser)
      queryClient.setQueryData(candidateProfileKeys.me, updatedProfile)
      form.reset({ ...values, full_name: updatedUser.full_name, phone: updatedUser.phone || '', bio: updatedProfile.bio || '' })
      toast.success('Đã lưu thông tin cá nhân.')
    } catch (error) {
      // Ưu tiên gắn lỗi vào đúng ô nếu backend trả lỗi theo field.
      if (applyServerErrors(form, error, { fields: FIELD_NAMES }).length) return
      toast.error(getApiErrorMessage(error, 'Không lưu được thông tin. Vui lòng thử lại.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex items-center gap-4">
        <Avatar size={64} src={user?.avatar_url || undefined} icon={<UserIcon />} />
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-slate-900 sm:text-xl">{m.candidate_personal_info_title()}</h1>
          <Button size="xs" variant="link" className="!px-0" icon={<CameraIcon />} onClick={() => setAvatarOpen(true)}>
            Đổi ảnh đại diện
          </Button>
          <span className="ml-2 text-xs text-slate-500">JPG, PNG, WebP ≤ 5 MB</span>
        </div>
      </div>
      <AvatarEditorModal open={avatarOpen} onClose={() => setAvatarOpen(false)} />

      {profileQuery.isPending ? (
        <SkeletonBlock rows={5} className="mt-6" />
      ) : profileQuery.isError ? (
        // Không hiện form khi chưa đọc được hồ sơ: lưu lúc đó sẽ xoá ngày sinh/giới thiệu đang có.
        <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-600">
          {m.candidate_personal_info_load_error()}
          <Button onClick={() => profileQuery.refetch()}>{m.candidate_personal_info_retry()}</Button>
        </div>
      ) : (
        <FormProvider {...form}>
          <form noValidate onSubmit={form.handleSubmit(handleSave)} className="ds-form-legacy grid gap-x-4 sm:grid-cols-2">
            <FormField
              name="full_name"
              required={false}
              label={label('Họ và tên', true)}
              rules={{
                validate: (value) => Boolean(String(value || '').trim()) || 'Vui lòng nhập họ và tên.',
                minLength: { value: 2, message: 'Họ và tên cần ít nhất 2 ký tự.' },
                maxLength: { value: 255, message: 'Họ và tên quá dài.' },
              }}
            >
              {({ fieldState: _fieldState, ...field }) => <Input {...field} placeholder="Nhập họ và tên" onClear={() => field.onChange('')} />}
            </FormField>

            <FormField name="date_of_birth" label={label(m.candidate_personal_info_dob())}>
              <DatePicker className="w-full" placeholder="DD/MM/YYYY" max={latestBirthDate()} allowClear />
            </FormField>

            <FormField
              name="phone"
              label={label('Số điện thoại')}
              rules={{ pattern: { value: PHONE_PATTERN, message: 'Số điện thoại không hợp lệ (VD: 0912345678).' } }}
            >
              {({ fieldState: _fieldState, ...field }) => <Input {...field} placeholder="Nhập số điện thoại" inputMode="tel" onClear={() => field.onChange('')} />}
            </FormField>

            <Field
              label={(
                <span className="inline-flex items-center gap-1">
                  {label('Email')}
                  <Tooltip content={m.candidate_personal_info_email_hint()}>
                    <CircleHelpIcon aria-label={m.candidate_personal_info_email_hint()} tabIndex={0} className="text-slate-400" />
                  </Tooltip>
                </span>
              )}
            >
              <Input value={user?.email || ''} disabled />
            </Field>

            <FormField name="bio" label={label(m.candidate_personal_info_bio())} className="sm:col-span-2">
              <Textarea
                rows={3}
                maxLength={BIO_MAX_LENGTH}
                showCount
                placeholder={m.candidate_personal_info_bio_placeholder()}
              />
            </FormField>

            <div className="text-right sm:col-span-2">
              <Button variant="primary" type="submit" loading={saving}>
                Lưu thông tin
              </Button>
            </div>
          </form>
        </FormProvider>
      )}
    </section>
  )
}
