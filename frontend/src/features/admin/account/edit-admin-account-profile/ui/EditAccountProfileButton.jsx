import { useMutation, useQueryClient } from '@tanstack/react-query'
import { PencilIcon } from 'lucide-react'
import { useId, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import {
  adminAccountKeys,
  getAdminAccountProfile,
  updateAdminAccountProfile,
} from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input, NumberField, Select, Textarea } from '@/shared/ui/core'

const GENDER_OPTIONS = [
  { value: '', label: 'Chưa cập nhật' },
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
]
const GENDER = { name: 'gender', label: 'Giới tính', control: <Select options={GENDER_OPTIONS} /> }
const text = (maxLength) => <Input maxLength={maxLength} />
const url = <Input type="url" />

// Hồ sơ theo vai trò: chỉ các ô này được gửi lên, không gửi lại toàn bộ hồ sơ đã tải.
const ROLE_FIELDS = {
  candidate: [
    { name: 'headline', label: 'Tiêu đề nghề nghiệp', control: text(255) },
    { name: 'current_position', label: 'Vị trí hiện tại', control: text(255) },
    { name: 'desired_position', label: 'Vị trí mong muốn', control: text(255) },
    GENDER,
    { name: 'experience_years', label: 'Số năm kinh nghiệm', control: <NumberField min={0} max={99} step={0.5} /> },
    { name: 'education_level', label: 'Trình độ học vấn', control: text(255) },
    { name: 'address', label: 'Địa chỉ', control: <Textarea rows={2} />, full: true },
    { name: 'bio', label: 'Giới thiệu', control: <Textarea rows={3} />, full: true },
    { name: 'career_objective', label: 'Mục tiêu nghề nghiệp', control: <Textarea rows={3} />, full: true },
    { name: 'portfolio_url', label: 'Portfolio', control: url },
    { name: 'github_url', label: 'GitHub', control: url },
    { name: 'linkedin_url', label: 'LinkedIn', control: url },
  ],
  employer: [
    { name: 'position_title', label: 'Chức danh', control: text(255) },
    GENDER,
    { name: 'contact_phone', label: 'Số liên hệ', control: text(20) },
  ],
}

function initialValues(account, profile) {
  const roleProfile = profile?.[account.role] || {}
  return {
    full_name: account.full_name,
    // Số đã che (***) không phải giá trị thật nên để trống cho admin nhập lại.
    phone: account.phone?.startsWith('***') ? '' : account.phone,
    ...Object.fromEntries((ROLE_FIELDS[account.role] || []).map(({ name }) => [name, roleProfile[name]])),
  }
}

/** Nút "Sửa hồ sơ" ở đầu trang chi tiết: tải hồ sơ hiện tại rồi mở hộp sửa các trường an toàn. */
export default function EditAccountProfileButton({ account }) {
  const formId = useId()
  const queryClient = useQueryClient()
  const form = useAppForm()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const publicId = account.public_id

  const save = useMutation({
    mutationFn: (values) => updateAdminAccountProfile(publicId, values),
    onSuccess: async () => {
      message.success('Đã cập nhật hồ sơ tài khoản.')
      setOpen(false)
      await queryClient.invalidateQueries({ queryKey: adminAccountKeys.all })
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error))
    },
  })

  const start = async () => {
    setLoading(true)
    try {
      const profile = await queryClient.fetchQuery({
        queryKey: adminAccountKeys.profile(publicId),
        queryFn: ({ signal }) => getAdminAccountProfile(publicId, { signal }),
      })
      form.reset(initialValues(account, profile))
      setOpen(true)
    } catch (error) {
      message.error(getApiErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button icon={<PencilIcon aria-hidden />} loading={loading} onClick={start}>{m.admin_account_list_edit()}</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        dismissible={!save.isPending}
        size="lg"
        title="Sửa hồ sơ an toàn"
        footer={(
          <>
            <Button disabled={save.isPending} onClick={() => setOpen(false)}>{m.common_action_cancel()}</Button>
            <Button type="submit" form={formId} variant="primary" loading={save.isPending}>Lưu thay đổi</Button>
          </>
        )}
      >
        <FormProvider {...form}>
          <form id={formId} noValidate className="grid gap-x-4 gap-y-3.5 md:grid-cols-2" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
            <FormField
              name="full_name"
              label="Họ và tên"
              rules={{
                required: 'Nhập họ và tên.',
                minLength: { value: 2, message: 'Họ tên cần ít nhất 2 ký tự.' },
              }}
            >
              <Input maxLength={255} />
            </FormField>
            <FormField name="phone" label="Điện thoại tài khoản"><Input maxLength={20} /></FormField>
            {(ROLE_FIELDS[account.role] || []).map((field) => (
              <FormField key={field.name} name={field.name} label={field.label} className={field.full ? 'md:col-span-2' : undefined}>
                {field.control}
              </FormField>
            ))}
          </form>
        </FormProvider>
      </Dialog>
    </>
  )
}
