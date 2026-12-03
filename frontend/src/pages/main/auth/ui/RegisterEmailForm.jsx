import { ArrowRightIcon, CircleCheckIcon, CircleXIcon, LockIcon, MailIcon, UserIcon } from 'lucide-react'
import { FormProvider } from 'react-hook-form'
import { validatePassword, PasswordRequirements } from '@/entities/account/account'
import { settingText, useSiteSettings } from '@/entities/system/site-settings'
import { Alert, Checkbox, FormField, Input, PasswordInput, Spinner } from '@/shared/ui/core'
import { EMAIL_PATTERN } from '../model/use-register-form'

const LABEL = 'text-sm font-semibold text-gray-700 dark:text-gray-300'
const CONTROL = '!rounded-full !h-11 !text-base'

// Trạng thái kiểm tra email hiện bằng biểu tượng trong ô để form không đổi chiều cao.
const EMAIL_STATUS_ICON = {
  checking: <Spinner size={14} />,
  available: <CircleCheckIcon aria-hidden className="text-[#52c41a]" />,
  taken: <CircleXIcon aria-hidden className="text-[#ff4d4f]" />,
}

// Link văn bản pháp lý lấy từ cấu hình (nhóm Pháp lý & đồng ý); chưa có trang thì chỉ hiện chữ.
function LegalLink({ href, children }) {
  const url = settingText(href)
  if (!url) return <span className="font-semibold">{children}</span>
  return (
    <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-primary)] hover:underline">
      {children}
    </a>
  )
}

/** Ô mật khẩu có nút hiện/ẩn; linh vật che mắt theo trạng thái hiện của ô đang gõ. */
function RegisterPasswordField({ name, label, rules, placeholder, registration }) {
  return (
    <FormField name={name} required={false} label={<span className={LABEL}>{label}</span>} rules={rules}>
      {({ fieldState: _fieldState, ...field }) => (
        <PasswordInput
          {...field}
          size="lg"
          autoComplete="new-password"
          prefix={<LockIcon />}
          placeholder={placeholder}
          onFocus={() => registration.focusMascotField(name)}
          onBlur={() => {
            field.onBlur()
            registration.blurMascotField()
          }}
          visible={registration.passwordVisibility[name]}
          onVisibleChange={(visible) => registration.setPasswordVisible(name, visible)}
          className={CONTROL}
        />
      )}
    </FormField>
  )
}

/** Form đăng ký bằng email của ứng viên (state và gửi nằm ở `useRegisterForm`). */
export default function RegisterEmailForm({ registration }) {
  const { settings, siteName } = useSiteSettings()
  const { form, error, setError, loading, emailCheck, password } = registration

  return (
    <>
      {error && (
        <Alert tone="error" title={error} className="mb-4 !rounded-xl" onClose={() => setError('')} />
      )}

      <FormProvider {...form}>
        <form noValidate onSubmit={registration.submit}>
          <div className="reg-grid">
            <FormField
              name="full_name"
              required={false}
              label={<span className={LABEL}>Họ và tên</span>}
              rules={{ required: 'Vui lòng nhập họ tên' }}
            >
              <Input size="lg" prefix={<UserIcon />} autoComplete="name" placeholder="Nhập họ và tên" className={CONTROL} />
            </FormField>
            <FormField
              name="email"
              required={false}
              label={<span className={LABEL}>Email</span>}
              rules={{
                required: 'Vui lòng nhập email',
                pattern: { value: EMAIL_PATTERN, message: 'Email không hợp lệ' },
              }}
              description={emailCheck.message || undefined}
              className={emailCheck.status === 'taken' ? 'reg-email--taken' : undefined}
            >
              {({ fieldState, ...field }) => (
                <Input
                  {...field}
                  size="lg"
                  autoComplete="email"
                  prefix={<MailIcon />}
                  suffix={EMAIL_STATUS_ICON[emailCheck.status]}
                  invalid={emailCheck.status === 'taken' || Boolean(fieldState.error)}
                  placeholder="ten@email.com"
                  onFocus={() => registration.focusMascotField('email')}
                  onBlur={() => {
                    field.onBlur()
                    registration.blurMascotField()
                  }}
                  className={CONTROL}
                />
              )}
            </FormField>
            <RegisterPasswordField
              name="password"
              label="Mật khẩu"
              placeholder="Nhập mật khẩu"
              rules={{ required: 'Vui lòng nhập mật khẩu', validate: validatePassword() }}
              registration={registration}
            />
            {password && (
              <div className="reg-requirements">
                <PasswordRequirements password={password} />
              </div>
            )}
            <RegisterPasswordField
              name="confirm_password"
              label="Xác nhận mật khẩu"
              placeholder="Nhập lại mật khẩu"
              rules={{
                required: 'Vui lòng xác nhận mật khẩu',
                validate: (value, values) => !value || value === values.password || 'Mật khẩu xác nhận không khớp',
                deps: ['password'],
              }}
              registration={registration}
            />
          </div>
          <FormField
            name="terms"
            valueProp="checked"
            className="reg-terms"
            rules={{ validate: (value) => Boolean(value) || 'Bạn cần đồng ý với điều khoản để tiếp tục' }}
          >
            <Checkbox>
              <span className="text-sm text-gray-600 dark:text-gray-300">
                Tôi đã đọc và đồng ý với{' '}
                <LegalLink href={settings.legal_terms_url}>Điều khoản dịch vụ</LegalLink>{' '}
                và{' '}
                <LegalLink href={settings.legal_privacy_url}>Chính sách quyền riêng tư</LegalLink>{' '}
                của {siteName}.
              </span>
            </Checkbox>
          </FormField>
          <button
            type="submit"
            disabled={loading}
            className="reg-submit flex h-11 w-full items-center justify-center gap-2.5 rounded-full px-6 text-base font-bold text-white cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="white" strokeWidth="4"/>
                  <path className="opacity-75" fill="white" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                Đang tạo tài khoản...
              </>
            ) : (
              <>
                Đăng ký
                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-white/20">
                  <ArrowRightIcon className="text-xs" />
                </span>
              </>
            )}
          </button>
        </form>
      </FormProvider>
    </>
  )
}
