import { useMutation, useQuery } from '@tanstack/react-query'
import { LockIcon, ShieldCheckIcon } from 'lucide-react'
import { FormProvider } from 'react-hook-form'
import { useSearchParams } from 'react-router'
import { PasswordRequirements, validatePassword } from '@/entities/account/account'
import {
  acceptAdminInvitation,
  adminAccountKeys,
  validateAdminInvitation,
} from '@/entities/account/admin-account'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { m } from '@/shared/config/i18n'
import { adminPath } from '@/shared/config/portals'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { message } from '@/shared/lib/toast'
import { Button, FormField, LinkButton, LoadingState, PasswordInput, ResultState, SkeletonText, TextLink } from '@/shared/ui/core'

const LOGIN_URL = adminPath('/dang-nhap')

/** Người được mời đặt mật khẩu qua liên kết ký trong email để kích hoạt tài khoản quản trị. */
export default function AcceptAdminInvitation() {
  const [searchParams] = useSearchParams()
  // Token ký của Django chỉ gồm chữ, số và `-_:`; bỏ phần dính theo khi copy (vd. `\n\nLiên…` từ log).
  const token = (searchParams.get('token') || '').match(/^[\w:-]*/)[0]
  const form = useAppForm({ defaultValues: { password: '', password_confirm: '' } })
  const password = form.watch('password')
  const accept = useMutation({
    mutationFn: (values) => acceptAdminInvitation({ token, ...values }),
    onSuccess: () => message.success('Tài khoản Admin đã được kích hoạt.'),
    onError: (error) => {
      if (!applyServerErrors(form, error).length) message.error(getApiErrorMessage(error, 'Không thể kích hoạt tài khoản.'))
    },
  })
  const query = useQuery({
    queryKey: [...adminAccountKeys.all, 'invitation-validation', token],
    queryFn: ({ signal }) => validateAdminInvitation(token, { signal }),
    enabled: Boolean(token) && !accept.isSuccess,
    retry: false,
  })

  if (!token || query.isError) {
    return (
      <ResultState
        status="error"
        title="Liên kết mời không còn hiệu lực"
        description={token
          ? getApiErrorMessage(query.error, 'Liên kết đã hết hạn, bị thu hồi hoặc đã được sử dụng.')
          : 'Liên kết đang thiếu token xác thực.'}
        action={<LinkButton to={LOGIN_URL}>Đến trang đăng nhập</LinkButton>}
      />
    )
  }

  if (accept.isSuccess) {
    return (
      <ResultState
        status="success"
        title="Tài khoản Admin đã sẵn sàng"
        description="Mật khẩu đã được thiết lập. Đăng nhập cổng quản trị để bắt đầu làm việc."
        action={<LinkButton to={LOGIN_URL} variant="primary">Đăng nhập Admin</LinkButton>}
      />
    )
  }

  if (query.isPending) return <LoadingState delay={600} fallback={<SkeletonText lines={6} />} />

  const invitation = query.data
  return (
    <div className="w-full">
      <header className="mb-6 grid justify-items-center gap-2 text-center">
        <span aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-strong">
          <ShieldCheckIcon className="size-6" />
        </span>
        <p className="m-0 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-strong">Admin invitation</p>
        <h1 className="m-0 text-2xl font-bold tracking-tight">Hoàn tất tài khoản quản trị</h1>
        <p className="m-0 text-sm text-fg-muted">
          {`Xin chào ${invitation.full_name}, hãy thiết lập mật khẩu để tham gia hệ thống.`}
        </p>
      </header>

      <p className="mb-5 break-all rounded-lg border border-line bg-subtle px-4 py-3 text-sm text-fg-muted">{invitation.email}</p>

      <FormProvider {...form}>
        <form noValidate className="grid gap-4" onSubmit={form.handleSubmit((values) => accept.mutate(values))}>
          <FormField
            name="password"
            label={m.account_password_new()}
            rules={{ required: m.account_auth_password_required(), validate: validatePassword() }}
          >
            <PasswordInput size="lg" prefix={<LockIcon aria-hidden />} maxLength={25} autoComplete="new-password" />
          </FormField>
          <PasswordRequirements password={password} />
          <FormField
            name="password_confirm"
            label={m.account_auth_confirm_password()}
            rules={{
              required: m.account_auth_confirm_password_required(),
              validate: (value, values) => value === values.password || m.account_password_mismatch(),
            }}
          >
            <PasswordInput size="lg" prefix={<LockIcon aria-hidden />} maxLength={25} autoComplete="new-password" />
          </FormField>
          <Button type="submit" variant="primary" size="lg" block loading={accept.isPending}>Kích hoạt tài khoản</Button>
        </form>
      </FormProvider>
      <p className="mt-5 text-center text-xs text-fg-muted">
        Đã có tài khoản? <TextLink to={LOGIN_URL}>Đăng nhập Admin</TextLink>
      </p>
    </div>
  )
}
