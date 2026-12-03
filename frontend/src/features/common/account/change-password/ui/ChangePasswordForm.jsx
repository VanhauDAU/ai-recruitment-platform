import { LockIcon, MailIcon, ShieldCheckIcon } from 'lucide-react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { FormProvider } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { PasswordRequirements, validatePassword } from '@/entities/account/account'
import { useSession } from '@/entities/account/session'
import { getApiErrorMessage } from '@/shared/api/error-mapper'
import { setTokens } from '@/shared/api/token-store'
import { m } from '@/shared/config/i18n'
import { applyServerErrors, useAppForm } from '@/shared/lib/forms'
import { toast } from '@/shared/lib/toast'
import { Alert, Button, Checkbox, Field, FormField, Input, PasswordInput, SkeletonText } from '@/shared/ui/core'
import { changeCurrentPassword, getPasswordSetupRequirements, sendPasswordSetupCode } from '../api/change-password.api'
import { changePasswordKeys } from '../api/change-password.keys'

const SERVER_FIELDS = ['current_password', 'email_code', 'password']

// Ô nhập mã + nút gửi có đếm ngược theo `resend_after_seconds` từ backend.
function EmailCodeField({ email, initialWait = 0 }) {
  const [wait, setWait] = useState(initialWait)
  const [sent, setSent] = useState(false)
  // Máy chủ báo thời gian chờ mới: đếm lại từ đó ngay trong lần vẽ này.
  const [syncedWait, setSyncedWait] = useState(initialWait)
  if (syncedWait !== initialWait) {
    setSyncedWait(initialWait)
    setWait(initialWait)
  }

  useEffect(() => {
    if (wait <= 0) return undefined
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])
  const send = useMutation({
    mutationFn: sendPasswordSetupCode,
    onSuccess: (data) => {
      setSent(true)
      setWait(data.resend_after_seconds || 60)
      toast.success(m.account_password_code_sent({ email }))
    },
    onError: (error) => {
      const retryAfter = error.response?.data?.retry_after
      if (retryAfter) setWait(retryAfter)
      toast.error(getApiErrorMessage(error, m.account_password_code_send_failed()))
    },
  })
  const label = wait > 0
    ? m.account_password_code_wait({ seconds: wait })
    : sent ? m.account_password_code_resend() : m.account_password_code_send()

  return (
    <FormField name="email_code" label={m.account_password_code_label()} rules={{ required: m.account_password_code_required() }}>
      {({ fieldState: _fieldState, ...field }) => (
        <div className="flex gap-2">
          <Input
            {...field}
            className="min-w-0 flex-1"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={m.account_password_code_placeholder()}
            prefix={<ShieldCheckIcon aria-hidden />}
          />
          <Button onClick={() => send.mutate()} loading={send.isPending} disabled={wait > 0}>{label}</Button>
        </div>
      )}
    </FormField>
  )
}

/**
 * Form đặt/đổi mật khẩu dùng chung các cổng.
 *
 * Tài khoản OAuth chưa có mật khẩu không có mật khẩu hiện tại để đối chiếu nên nhập mã gửi
 * qua email (`email_code`). Phiên vừa đăng nhập Google được miễn mã; server quyết định.
 */
export default function ChangePasswordForm({
  defaultLogoutAllSessions = false,
  successRedirect,
  onSuccess,
  showEmail = false,
}) {
  const { user, setCurrentUser } = useSession()
  const navigate = useNavigate()
  const hasPassword = Boolean(user?.has_usable_password)
  const defaultValues = { current_password: '', email_code: '', password: '', confirm_password: '', logout_all_sessions: defaultLogoutAllSessions }
  const form = useAppForm({ defaultValues })
  const password = form.watch('password')
  // Hỏi trước khi người dùng điền form xem phiên này có cần mã không.
  const requirements = useQuery({
    queryKey: changePasswordKeys.requirements,
    queryFn: getPasswordSetupRequirements,
    enabled: !hasPassword,
    staleTime: 0,
    // Quyết định gắn với phiên và thời điểm: không dùng lại câu trả lời cũ.
    gcTime: 0,
  })
  // Cửa sổ miễn mã có thể hết trong lúc form đang mở: lỗi `email_code` khi lưu bật lại ô mã.
  const [codeDemanded, setCodeDemanded] = useState(false)
  const checking = !hasPassword && requirements.isPending
  // Không hỏi được server thì coi như cần mã.
  const needsCode = !hasPassword && !checking && (codeDemanded || requirements.data?.requires_email_code !== false)
  const codeMinutes = Math.max(1, Math.round((requirements.data?.email_code_ttl_seconds || 600) / 60))

  useEffect(() => {
    if (form.getValues('confirm_password')) form.trigger('confirm_password')
  }, [form, password])

  const mutation = useMutation({
    mutationFn: changeCurrentPassword,
    onSuccess: (result) => {
      // Thay access token trong memory; backend đã xoay refresh cookie và `sid`.
      if (result.tokens) setTokens(result.tokens)
      if (result.user) setCurrentUser(result.user)
      toast.success(result.detail || m.account_password_updated())
      form.reset(defaultValues)
      onSuccess?.(result)
      if (successRedirect) navigate(successRedirect, { replace: true })
    },
    onError: (error, payload) => {
      if (!hasPassword && !payload.email_code && error.response?.data?.email_code) {
        setCodeDemanded(true)
        toast.warning(m.account_password_google_expired())
        return
      }
      if (!applyServerErrors(form, error, { fields: SERVER_FIELDS }).length) {
        toast.error(getApiErrorMessage(error, m.account_password_update_failed()))
      }
    },
  })

  function submit(values) {
    mutation.mutate({
      current_password: values.current_password || '',
      ...(needsCode ? { email_code: values.email_code || '' } : {}),
      password: values.password,
      logout_all_sessions: Boolean(values.logout_all_sessions),
    })
  }

  return (
    <FormProvider {...form}>
      {/* Hai ô một hàng từ sm (một cột trên di động); thông báo, điều kiện mật khẩu và hàng nút trải hết chiều ngang. */}
      <form noValidate className="ds-native grid w-full gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(submit)}>
        {checking && <SkeletonText lines={2} className="sm:col-span-2" />}
        {!hasPassword && !checking && (
          <Alert tone="info" title={m.account_password_no_password_title()} className="sm:col-span-2">
            {needsCode
              ? m.account_password_code_desc({ email: user?.email || '', minutes: codeMinutes })
              : m.account_password_google_recent_desc()}
          </Alert>
        )}
        {showEmail && (
          <Field label={m.account_password_login_email()}>
            <Input autoComplete="username" value={user?.email || ''} readOnly prefix={<MailIcon aria-hidden />} />
          </Field>
        )}
        {hasPassword && (
          <FormField name="current_password" label={m.account_password_current()} rules={{ required: m.account_password_current_required() }}>
            <PasswordInput autoComplete="current-password" placeholder={m.account_password_current_required()} prefix={<LockIcon aria-hidden />} />
          </FormField>
        )}
        {needsCode && <EmailCodeField email={user?.email || ''} initialWait={requirements.data?.resend_after_seconds || 0} />}
        <FormField
          name="password"
          label={m.account_password_new()}
          rules={{ required: m.account_password_new_required(), validate: validatePassword() }}
        >
          <PasswordInput autoComplete="new-password" placeholder={m.account_password_new_required()} prefix={<LockIcon aria-hidden />} />
        </FormField>
        <FormField
          name="confirm_password"
          label={m.account_password_confirm()}
          rules={{
            required: m.account_password_confirm(),
            validate: (value, values) => value === values.password || m.account_password_mismatch(),
          }}
        >
          <PasswordInput autoComplete="new-password" placeholder={m.account_password_confirm()} prefix={<LockIcon aria-hidden />} />
        </FormField>
        {/* Sau ô nhập lại để hai ô mật khẩu mới nằm cùng hàng. */}
        <PasswordRequirements password={password} className="sm:col-span-2" />
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <FormField name="logout_all_sessions" valueProp="checked">
            <Checkbox>{m.account_password_logout_others()}</Checkbox>
          </FormField>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button onClick={() => form.reset(defaultValues)}>{m.account_password_cancel()}</Button>
            <Button type="submit" variant="primary" loading={mutation.isPending} disabled={checking}>
              {hasPassword ? m.account_password_submit_update() : m.account_password_submit_create()}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  )
}
