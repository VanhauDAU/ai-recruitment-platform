import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { FormProvider } from 'react-hook-form'
import { adminAccountKeys, updateAdminAccount } from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, Dialog, FormField, Input } from '@/shared/ui/core'

/** Sửa họ tên và số điện thoại; email, loại tài khoản và quyền đi luồng riêng. */
export default function AccountEditDialog({ account, onClose, onSaved }) {
  const queryClient = useQueryClient()
  const form = useAppForm({ defaultValues: { full_name: '', phone: '' } })
  const { reset } = form
  useEffect(() => {
    if (account) reset({ full_name: account.full_name || '', phone: account.phone || '' })
  }, [account, reset])

  const save = useMutation({
    mutationFn: (values) => updateAdminAccount(account.public_id, values),
    onSuccess: async (updated) => {
      message.success('Đã cập nhật hồ sơ tài khoản.')
      onSaved(updated)
      await queryClient.invalidateQueries({ queryKey: adminAccountKeys.all })
    },
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, 'Không thể cập nhật tài khoản.'))
    },
  })

  return (
    <Dialog
      open={Boolean(account)}
      onClose={onClose}
      dismissible={!save.isPending}
      title="Cập nhật hồ sơ tài khoản"
      description="Chỉ cập nhật thông tin liên hệ cơ bản. Email, loại tài khoản và quyền truy cập được quản lý bằng luồng riêng."
      footer={(
        <>
          <Button disabled={save.isPending} onClick={onClose}>{m.common_action_cancel()}</Button>
          <Button type="submit" form="account-edit-form" variant="primary" loading={save.isPending}>Lưu thay đổi</Button>
        </>
      )}
    >
      <FormProvider {...form}>
        <form id="account-edit-form" noValidate className="grid gap-4" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <FormField
            name="full_name"
            label="Họ và tên"
            rules={{
              required: 'Nhập họ tên.',
              minLength: { value: 2, message: 'Họ tên cần ít nhất 2 ký tự.' },
            }}
          >
            <Input autoFocus placeholder="Nguyễn Văn An" maxLength={255} />
          </FormField>
          <FormField
            name="phone"
            label="Số điện thoại"
            rules={{ pattern: { value: /^[+\d][\d\s.-]{7,19}$/, message: 'Số điện thoại chưa đúng định dạng.' } }}
          >
            <Input placeholder="090 123 4567" maxLength={20} />
          </FormField>
        </form>
      </FormProvider>
    </Dialog>
  )
}
